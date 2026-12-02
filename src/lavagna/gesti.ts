// Pointer input of the board (SPEC §9.4). Mouse, pen and fingers go through the same Pointer
// Events code: one pointer drives the current tool, a second finger turns the gesture into
// pan + pinch, the wheel zooms on the cursor, the middle button or Space+drag pans.
import type { Oggetto } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { useDocumento } from '../stato/documento';
import { alternaSimulazione, scenaVisibile } from '../stato/simulazione';
import { eLegame, useInterfaccia } from '../stato/interfaccia';
import { aggiungiCarrucola, aggiungiForza } from '../stato/nuoviCollegamenti';
import { mostraSuggerimento } from './suggerimenti';
import { azioneCollega } from './azioneCollega';
import { calamita } from './calamita';
import { agganciaCorpo, SOGLIA_AGGANCIO_PX } from './aggancioSuperfici';
import { isCorpo } from '../fisica/modello/scena';
import { aggiungiOggetto, nuovoId, unitaDiScala } from '../stato/nuoviOggetti';
import {
  azioneManiglia,
  azionePan,
  azionePenna,
  azionePinch,
  azioneRettangolo,
  azioneRuota,
  azioneSposta,
  SOGLIA_TRASCINAMENTO,
  type Azione,
  type Contesto,
  type PuntoEvento,
} from './azioni';
import { larghezzaVisibile, schermoAMondo, zoomIntorno } from './camera';
import { distanzaPx } from './forme';
import { agganciaA, griglia } from './griglia';
import { manigliaSotto } from './maniglie';

/** The pick zone of an object is at least 12 px wide even when it is tiny (SPEC §9.4). */
export const TOLLERANZA_PRESA_PX = 12;
/** A still finger held this long on the background starts a rectangle selection (SPEC §9.4). */
const PRESSIONE_LUNGA_MS = 500;

/** The topmost object under screen point `s`, preferring the ones actually under it. */
export function oggettoSotto(oggetti: readonly Oggetto[], ctx: Contesto, s: Vec2): Oggetto | undefined {
  const camera = ctx.camera();
  const p = schermoAMondo(camera, s);
  let migliore: Oggetto | undefined;
  let distanzaMigliore = Infinity;
  for (let i = oggetti.length - 1; i >= 0; i--) {
    const o = oggetti[i]!;
    const d = distanzaPx(o, p, camera.scala, oggetti);
    if (d <= TOLLERANZA_PRESA_PX && d < distanzaMigliore - 0.5) {
      migliore = o;
      distanzaMigliore = d;
      if (d === 0) break;
    }
  }
  return migliore;
}

export class Gesti {
  private readonly puntatori = new Map<number, { s: Vec2; tipo: string }>();
  private azione: Azione | null = null;
  private pinch: ReturnType<typeof azionePinch> | null = null;
  private pressioneLunga: ReturnType<typeof setTimeout> | undefined;
  private spazio = false;
  /** Space was held to pan: releasing it does not start or pause the simulation. */
  private spazioPerPan = false;
  /** Once a pen has been seen, fingers pan while the pen tool is on (SPEC §9.4). */
  private pennaVista = false;
  private tocco: {
    inizio: Vec2;
    mosso: boolean;
    suVuoto: boolean;
    oggetto: Oggetto | undefined;
    shift: boolean;
    /** The object was already selected before this press (a second tap edits a text). */
    giaSelezionato?: boolean;
  } | null = null;

  constructor(
    private readonly el: HTMLElement,
    private readonly ctx: Contesto,
  ) {
    el.addEventListener('pointerdown', this.giu);
    el.addEventListener('pointermove', this.muovi);
    el.addEventListener('pointerup', this.su);
    el.addEventListener('pointercancel', this.cancella);
    el.addEventListener('wheel', this.rotella, { passive: false });
    el.addEventListener('contextmenu', this.menu);
    window.addEventListener('keydown', this.tasto);
    window.addEventListener('keyup', this.tasto);
  }

  distruggi(): void {
    this.el.removeEventListener('pointerdown', this.giu);
    this.el.removeEventListener('pointermove', this.muovi);
    this.el.removeEventListener('pointerup', this.su);
    this.el.removeEventListener('pointercancel', this.cancella);
    this.el.removeEventListener('wheel', this.rotella);
    this.el.removeEventListener('contextmenu', this.menu);
    window.removeEventListener('keydown', this.tasto);
    window.removeEventListener('keyup', this.tasto);
    clearTimeout(this.pressioneLunga);
  }

  /** Cancels the gesture in progress (Esc). */
  annulla(): boolean {
    if (!this.azione) return false;
    this.azione.annulla();
    this.azione = null;
    this.tocco = null;
    return true;
  }

  private punto(e: PointerEvent | WheelEvent): PuntoEvento {
    const r = this.el.getBoundingClientRect();
    return { s: { x: e.clientX - r.left, y: e.clientY - r.top }, shift: e.shiftKey, alt: e.altKey };
  }

  private menu = (e: MouseEvent) => {
    // the board has its own long-press and right-click behaviour: never the browser menu
    e.preventDefault();
    // fingers and pens open it with the long-press timer below (iOS never sends this event)
    if (
      'pointerType' in e &&
      (e as PointerEvent).pointerType !== 'mouse' &&
      (e as PointerEvent).pointerType !== ''
    )
      return;
    const r = this.el.getBoundingClientRect();
    this.apriMenu({ x: e.clientX - r.left, y: e.clientY - r.top }, { x: e.clientX, y: e.clientY });
  };

  /** Context menu on the object under `s` (SPEC §9.3), or on the selection / the board. */
  private apriMenu(s: Vec2, pagina: Vec2): void {
    const ui = useInterfaccia.getState();
    const o = oggettoSotto(scenaVisibile().oggetti, this.ctx, s);
    if (o && !ui.selezione.includes(o.id)) ui.seleziona([o.id]);
    ui.imposta({ menu: pagina });
  }

  private tasto = (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    const bersaglio = e.target as HTMLElement | null;
    if (bersaglio?.closest('input, textarea, select, [contenteditable="true"]')) return;
    const giu = e.type === 'keydown';
    if (giu && !this.spazio) this.spazioPerPan = false;
    // a tap of Space starts or pauses the simulation (SPEC §9.4); held with a drag, it pans
    if (!giu && this.spazio && !this.spazioPerPan) alternaSimulazione();
    this.spazio = giu;
    this.el.style.cursor = this.spazio ? 'grab' : '';
    e.preventDefault();
  };

  private rotella = (e: WheelEvent) => {
    e.preventDefault();
    const unita = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const fattore = Math.exp(-e.deltaY * unita * (e.ctrlKey ? 0.01 : 0.0015));
    this.ctx.impostaCamera(zoomIntorno(this.ctx.camera(), this.punto(e).s, fattore));
  };

  private giu = (e: PointerEvent) => {
    if (e.pointerType === 'pen') this.pennaVista = true;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      // not an active pointer (synthetic events): the gesture works without capture
    }
    const p = this.punto(e);
    this.puntatori.set(e.pointerId, { s: p.s, tipo: e.pointerType });

    if (this.puntatori.size === 2) {
      // a second finger: whatever the first one was doing is cancelled, the two fingers pan and zoom
      clearTimeout(this.pressioneLunga);
      this.annulla();
      const [a, b] = [...this.puntatori.values()];
      if (a && b) this.pinch = azionePinch(this.ctx, a.s, b.s);
      return;
    }
    if (this.puntatori.size > 2) return;
    this.inizia(e, p);
  };

  private inizia(e: PointerEvent, p: PuntoEvento): void {
    const ui = useInterfaccia.getState();
    const tocco = e.pointerType === 'touch';
    const pan =
      e.button === 1 ||
      this.spazio ||
      ui.strumento === 'mano' ||
      (ui.strumento === 'penna' && tocco && this.pennaVista);
    if (pan) {
      if (this.spazio) this.spazioPerPan = true;
      this.azione = azionePan(this.ctx, p);
      return;
    }
    switch (ui.strumento) {
      case 'penna':
        if (!useDocumento.getState().solaLettura) this.azione = azionePenna(this.ctx, p);
        return;
      case 'testo':
      case 'inserisci':
        this.tocco = { inizio: p.s, mosso: false, suVuoto: true, oggetto: undefined, shift: p.shift };
        this.azione = azionePan(this.ctx, p);
        return;
      case 'selezione':
        this.iniziaSelezione(e, p);
        return;
      case 'collega':
        if (!useDocumento.getState().solaLettura && eLegame(ui.paletta)) {
          this.azione = azioneCollega(this.ctx, p, ui.paletta);
        }
        return;
      default:
    }
  }

  private iniziaSelezione(e: PointerEvent, p: PuntoEvento): void {
    const ui = useInterfaccia.getState();
    const { solaLettura } = useDocumento.getState();
    // objects are hit where they are seen (during a simulation, where they have moved)
    const oggetti = scenaVisibile().oggetti;
    const camera = this.ctx.camera();

    // the handles of the single selected object come before the objects under them
    const [unico] = ui.selezione;
    if (unico && ui.selezione.length === 1 && !solaLettura) {
      const o = oggetti.find((x) => x.id === unico);
      const m = o && manigliaSotto(o, camera, p.s, ui.presentazione ? 1.5 : 1);
      if (m) {
        this.azione =
          m.tipo === 'rotazione' ? azioneRuota(this.ctx, unico) : azioneManiglia(this.ctx, unico, m.chiave);
        return;
      }
    }

    const o = oggettoSotto(oggetti, this.ctx, p.s);
    const aggiungi = p.shift || ui.selezioneMultipla;
    this.tocco = {
      inizio: p.s,
      mosso: false,
      suVuoto: !o,
      oggetto: o,
      shift: aggiungi,
      giaSelezionato: !!o && ui.selezione.includes(o.id),
    };
    if (o) {
      if (!ui.selezione.includes(o.id)) ui.seleziona(aggiungi ? [...ui.selezione, o.id] : [o.id]);
      const ids = useInterfaccia.getState().selezione;
      this.azione = solaLettura ? azionePan(this.ctx, p) : azioneSposta(this.ctx, p, ids, o);
      if (e.pointerType !== 'mouse') {
        // a finger or pen held still on an object opens its context menu
        this.pressioneLunga = setTimeout(() => {
          if (!this.tocco || this.tocco.mosso) return;
          this.annulla();
          const r = this.el.getBoundingClientRect();
          this.apriMenu(p.s, { x: p.s.x + r.left, y: p.s.y + r.top });
          navigator.vibrate?.(10);
        }, PRESSIONE_LUNGA_MS);
      }
      return;
    }
    if (e.pointerType === 'touch') {
      // a finger on the background pans; held still it becomes a rectangle selection
      this.azione = azionePan(this.ctx, p);
      this.pressioneLunga = setTimeout(() => {
        if (this.tocco && !this.tocco.mosso) {
          this.azione = azioneRettangolo(this.ctx, p);
          this.tocco = null;
          navigator.vibrate?.(10);
        }
      }, PRESSIONE_LUNGA_MS);
      return;
    }
    this.azione = azioneRettangolo(this.ctx, p);
  }

  private muovi = (e: PointerEvent) => {
    const voce = this.puntatori.get(e.pointerId);
    if (!voce) return;
    const p = this.punto(e);
    voce.s = p.s;
    if (this.pinch) {
      const [a, b] = [...this.puntatori.values()];
      if (a && b) this.pinch.aggiorna(a.s, b.s);
      return;
    }
    if (this.tocco && !this.tocco.mosso) {
      if (Math.hypot(p.s.x - this.tocco.inizio.x, p.s.y - this.tocco.inizio.y) < SOGLIA_TRASCINAMENTO) return;
      this.tocco.mosso = true;
      clearTimeout(this.pressioneLunga);
    }
    this.azione?.muovi(p);
  };

  private su = (e: PointerEvent) => {
    if (!this.puntatori.delete(e.pointerId)) return;
    clearTimeout(this.pressioneLunga);
    if (this.pinch) {
      // the gesture ends when the last finger lifts
      if (this.puntatori.size === 0) this.pinch = null;
      return;
    }
    const p = this.punto(e);
    this.azione?.fine(p);
    this.azione = null;
    const tocco = this.tocco;
    this.tocco = null;
    if (tocco && !tocco.mosso) this.tap(tocco, p);
  };

  private cancella = (e: PointerEvent) => {
    this.puntatori.delete(e.pointerId);
    clearTimeout(this.pressioneLunga);
    if (this.puntatori.size === 0) this.pinch = null;
    this.annulla();
  };

  /** A press without movement. */
  private tap(tocco: NonNullable<Gesti['tocco']>, p: PuntoEvento): void {
    const ui = useInterfaccia.getState();
    const doc = useDocumento.getState();
    const camera = this.ctx.camera();
    if (ui.strumento === 'selezione') {
      if (tocco.suVuoto) {
        if (!tocco.shift) ui.seleziona([]);
      } else if (tocco.oggetto) {
        const id = tocco.oggetto.id;
        if (tocco.shift) {
          // Shift+click on a selected object takes it out of the selection
          const prima = ui.selezione;
          if (prima.includes(id) && prima.length > 1 && prima.at(-1) !== id)
            ui.seleziona(prima.filter((x) => x !== id));
        } else if (tocco.giaSelezionato && tocco.oggetto.tipo === 'testo' && !doc.solaLettura) {
          ui.imposta({ selezione: [id], testoInModifica: id });
        } else {
          ui.seleziona([id]);
        }
      }
      return;
    }
    if (doc.solaLettura) return;
    let q = schermoAMondo(camera, p.s);
    if (ui.agganciaGriglia && !p.alt) {
      const { passo } = griglia(camera.scala);
      q = { x: agganciaA(q.x, passo), y: agganciaA(q.y, passo) };
    }
    let nuovo = '';
    if (ui.strumento === 'testo') {
      // on an existing text the text tool edits it instead of starting a new one
      const sotto = oggettoSotto(doc.documento.scena.oggetti, this.ctx, p.s);
      if (sotto?.tipo === 'testo') {
        ui.imposta({ selezione: [sotto.id], testoInModifica: sotto.id });
        return;
      }
      doc.modifica((s) => {
        nuovo = nuovoId(s);
        s.oggetti.push({ tipo: 'testo', id: nuovo, posizione: q, testo: '', dimensione: 20 });
      });
      ui.imposta({ selezione: [nuovo], testoInModifica: nuovo });
      return;
    }
    if (ui.strumento === 'inserisci') {
      const u = unitaDiScala(larghezzaVisibile(camera));
      const voce = ui.paletta;
      const sotto = oggettoSotto(doc.documento.scena.oggetti, this.ctx, p.s);
      const corpo = sotto && isCorpo(sotto) ? sotto : undefined;
      if (voce === 'forza') {
        // a force needs a body to act on
        if (!corpo) {
          mostraSuggerimento('forza');
          return;
        }
        doc.modifica((s) => {
          nuovo = aggiungiForza(s, corpo.id);
        });
      } else if (voce === 'carrucola') {
        // on a body it is a mobile pulley carried by it; near a surface it hangs on it (the
        // magnet, as for the links) and follows it; elsewhere it is fixed in the world
        const c = p.alt
          ? null
          : calamita(doc.documento.scena.oggetti, schermoAMondo(camera, p.s), camera.scala);
        const centro = c?.aggancio ?? { corpo: null, punto: q };
        doc.modifica((s) => {
          nuovo = aggiungiCarrucola(s, centro, 0.15 * u);
        });
      } else if (!eLegame(voce)) {
        const aggancia = ui.agganciaSuperfici && !p.alt;
        doc.modifica((s) => {
          nuovo = aggiungiOggetto(s, voce, q, u);
          const c = s.oggetti.find((o) => o.id === nuovo) as Oggetto | undefined;
          if (!aggancia || !c || !isCorpo(c)) return;
          const a = agganciaCorpo(
            c,
            s.oggetti as Oggetto[],
            SOGLIA_AGGANCIO_PX / camera.scala,
            new Set([nuovo]),
          );
          if (a) {
            c.posizione = a.posizione;
            c.angolo = a.angolo;
          }
        });
      }
      if (nuovo) ui.imposta({ selezione: [nuovo], strumento: 'selezione' });
    }
  }
}
