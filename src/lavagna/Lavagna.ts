// Controller of the board canvas (SPEC §9): owns the camera, draws only when something changes
// (one frame at most per animation frame), keeps the canvas sharp on high-density screens and
// follows the theme. React hosts it in a single component (LavagnaCanvas.tsx).
import type { Pennello } from './disegnoOggetti';
import type { Vec2 } from '../fisica/modello/vettore';
import { useDocumento } from '../stato/documento';
import { registroAttivo, scenaVisibile, useSimulazione } from '../stato/simulazione';
import { CacheScia, sciaDi } from './scia';
import { useInterfaccia } from '../stato/interfaccia';
import { registraAnteprima } from '../stato/salvataggio';
import { soluzioneVisibile } from '../stato/soluzione';
import { immagine, type OpzioniImmagine } from './anteprima';
import type { Contesto } from './azioni';
import {
  cameraDaVista,
  inquadra,
  larghezzaVisibile,
  ridimensiona,
  schermoAMondo,
  vistaDaCamera,
  zoomIntorno,
  type Camera,
} from './camera';
import { leggiColori, type Colori } from './colori';
import { disegnaLavagna } from './disegno';
import { riquadro, unisciRiquadri } from './forme';
import { Gesti } from './gesti';

/** The view is written to the document (and saved) this long after the camera stops. */
const RITARDO_VISTA_MS = 400;

export class Lavagna implements Contesto {
  rettangolo: Contesto['rettangolo'] = null;
  tratto: Contesto['tratto'] = null;
  legame: Contesto['legame'] = null;
  guida: string | null = null;

  private cam: Camera;
  private colori: Colori;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly gesti: Gesti;
  private richiesta = 0;
  private timerVista: ReturnType<typeof setTimeout> | undefined;
  private readonly pulizie: (() => void)[] = [];
  /** Last view written by the board itself: a different one in the store comes from outside. */
  private vistaScritta: unknown = null;
  /** Time taken by the last frame, ms (read by the performance tests). */
  ultimoFrameMs = 0;
  private readonly cacheScia = new CacheScia();

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D non disponibile');
    this.ctx = ctx;
    this.colori = leggiColori(canvas);
    const r = canvas.getBoundingClientRect();
    this.cam = cameraDaVista(useDocumento.getState().documento.vista.camera, r.width, r.height);
    this.gesti = new Gesti(canvas, this);

    const osservatore = new ResizeObserver(() => this.adattaDimensioni());
    osservatore.observe(canvas);
    const tema = new MutationObserver(() => this.aggiornaColori());
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    const media = matchMedia('(prefers-color-scheme: dark)');
    const cambioTema = () => this.aggiornaColori();
    media.addEventListener('change', cambioTema);
    const viaDoc = useDocumento.subscribe((stato, prima) => {
      if (stato.documento.vista !== prima.documento.vista && stato.documento.vista !== this.vistaScritta) {
        // a new board was opened, or the view changed from outside: follow it
        this.cam = cameraDaVista(stato.documento.vista.camera, this.cam.larghezza, this.cam.altezza);
      }
      if (stato.documento !== prima.documento) this.richiediDisegno();
    });
    const viaUi = useInterfaccia.subscribe(() => this.richiediDisegno());
    const viaSim = useSimulazione.subscribe(() => this.richiediDisegno());
    this.pulizie.push(
      () => osservatore.disconnect(),
      () => tema.disconnect(),
      () => media.removeEventListener('change', cambioTema),
      viaDoc,
      viaUi,
      viaSim,
    );
    registraAnteprima(() =>
      this.immagine({ larghezza: 320, altezza: 200, densita: 1, griglia: false, tutta: true }),
    );
    this.pulizie.push(() => registraAnteprima(null));
    this.adattaDimensioni();
  }

  distruggi(): void {
    this.salvaVista();
    this.gesti.distruggi();
    for (const pulisci of this.pulizie) pulisci();
    cancelAnimationFrame(this.richiesta);
  }

  // --- Contesto (used by the tool actions) ---

  camera(): Camera {
    return this.cam;
  }

  impostaCamera(c: Camera): void {
    this.cam = c;
    this.richiediDisegno();
    clearTimeout(this.timerVista);
    this.timerVista = setTimeout(() => this.salvaVista(), RITARDO_VISTA_MS);
  }

  colorePenna(): string {
    return this.colori.annotazione[useInterfaccia.getState().colorePenna];
  }

  richiediDisegno(): void {
    if (this.richiesta) return;
    this.richiesta = requestAnimationFrame(() => {
      this.richiesta = 0;
      this.disegna();
    });
  }

  // --- Commands from the interface ---

  annullaGesto(): boolean {
    return this.gesti.annulla();
  }

  zoom(fattore: number): void {
    this.impostaCamera(
      zoomIntorno(this.cam, { x: this.cam.larghezza / 2, y: this.cam.altezza / 2 }, fattore),
    );
  }

  /** «Inquadra tutto» (SPEC §9.1): every finite object in view; an empty board goes to the origin. */
  inquadraTutto(): void {
    const oggetti = useDocumento.getState().documento.scena.oggetti;
    const r = unisciRiquadri(oggetti.map((o) => riquadro(o, this.cam.scala)));
    if (!r) {
      this.tornaAllOrigine();
      return;
    }
    // a second pass with the new scale: the size of texts and thin shapes depends on the zoom
    const prima = inquadra(this.cam, r);
    const r2 = unisciRiquadri(oggetti.map((o) => riquadro(o, prima.scala))) ?? r;
    this.impostaCamera(inquadra(prima, r2));
  }

  tornaAllOrigine(): void {
    this.impostaCamera({ ...this.cam, centro: { x: 0, y: 0 } });
  }

  /** World point at the centre of the screen (where buttons place new objects). */
  centro(): Vec2 {
    return schermoAMondo(this.cam, { x: this.cam.larghezza / 2, y: this.cam.altezza / 2 });
  }

  larghezzaVisibile(): number {
    return larghezzaVisibile(this.cam);
  }

  /** A PNG of the scene: the preview of the list, or the export (SPEC §12.2, §12.3). */
  immagine(opzioni: OpzioniImmagine): Promise<Blob | undefined> {
    return immagine(useDocumento.getState().documento.scena, this.colori, this.cam, opzioni);
  }

  // --- Internals ---

  private salvaVista(): void {
    clearTimeout(this.timerVista);
    const vista = { camera: vistaDaCamera(this.cam) };
    const attuale = useDocumento.getState().documento.vista.camera;
    if (
      attuale.centro.x === vista.camera.centro.x &&
      attuale.centro.y === vista.camera.centro.y &&
      attuale.larghezza === vista.camera.larghezza
    )
      return;
    this.vistaScritta = vista;
    useDocumento.getState().impostaVista(vista);
  }

  private aggiornaColori(): void {
    this.colori = leggiColori(this.canvas);
    this.richiediDisegno();
  }

  private adattaDimensioni(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    // until the canvas has a real size the camera comes from the saved view; then it is kept
    this.cam =
      this.cam.larghezza > 1 && this.cam.altezza > 0
        ? ridimensiona(this.cam, width, height)
        : cameraDaVista(useDocumento.getState().documento.vista.camera, width, height);
    // the visible width changed with the viewport: the saved view follows it
    clearTimeout(this.timerVista);
    this.timerVista = setTimeout(() => this.salvaVista(), RITARDO_VISTA_MS);
    this.disegna();
  }

  private disegna(): void {
    const t0 = performance.now();
    const dpr = this.canvas.width / Math.max(1, this.cam.larghezza);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ui = useInterfaccia.getState();
    const scena = scenaVisibile();
    const registro = registroAttivo();
    const corrente = useSimulazione.getState().corrente;
    const datiScia =
      registro && corrente && ui.mostraScia ? sciaDi(registro, corrente.t, ui.stroboscopia) : null;
    const scia = datiScia
      ? (p: Pennello, colore: string) => this.cacheScia.disegna(p, datiScia, colore)
      : null;
    disegnaLavagna(this.ctx, this.cam, this.colori, scena, {
      soluzione: soluzioneVisibile(),
      grandezze: {
        forze: ui.mostraForze,
        risultante: ui.mostraRisultante,
        accelerazioni: ui.mostraAccelerazioni,
        scalaBloccata: ui.bloccaScala ? useDocumento.getState().id : null,
      },
      selezione: new Set(ui.selezione),
      rettangolo: this.rettangolo,
      tratto: this.tratto,
      legame: this.legame,
      guida: this.guida,
      grigliaVisibile: ui.grigliaVisibile,
      spessore: ui.presentazione ? 1.5 : 1,
      scia,
    });
    this.ultimoFrameMs = performance.now() - t0;
    // the view, readable from outside (end-to-end tests, debugging); costs nothing per frame
    this.canvas.dataset.scala = String(this.cam.scala);
    this.canvas.dataset.centro = `${this.cam.centro.x} ${this.cam.centro.y}`;
    this.canvas.dataset.frameMs = this.ultimoFrameMs.toFixed(2);
  }
}
