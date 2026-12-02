// Renderer of the board (SPEC §9.1): background, adaptive grid, objects, selection, handles,
// gesture previews and scale bar. It reads the scene and draws; it never changes anything.
import { isCollegamento, type Oggetto, type Scena } from '../fisica/modello/scena';
import type { Collegamento } from '../fisica/modello/collegamenti';
import type { Soluzione } from '../fisica/soluzione';
import type { Vec2 } from '../fisica/modello/vettore';
import { formatta } from '../formato/formatta';
import { mondoASchermo, riquadroVisibile, type Camera } from './camera';
import type { Colori } from './colori';
import { disegnaOggetto, percorso, type Pennello } from './disegnoOggetti';
import {
  disegnaCollegamento,
  disegnaForzaApplicata,
  disegnaGrandezze,
  type OpzioniGrandezze,
} from './disegnoFisica';
import { riquadro } from './forme';
import { barraDiScala, eForte, griglia, linee } from './griglia';
import { maniglie } from './maniglie';

export interface Sovrapposizioni {
  readonly selezione: ReadonlySet<string>;
  /** Rectangle selection in progress, screen coordinates. */
  readonly rettangolo: { readonly a: Vec2; readonly b: Vec2 } | null;
  /** Surface a dragged body is snapping onto, highlighted as a guide (SPEC §9.3). */
  readonly guida: string | null;
  /** Link being drawn, world coordinates. */
  readonly legame: { readonly collegamento: Collegamento; readonly calamite: readonly Vec2[] } | null;
  /** Pen stroke in progress, world coordinates. */
  readonly tratto: {
    readonly punti: readonly Vec2[];
    readonly spessore: number;
    readonly colore: string;
  } | null;
  readonly grigliaVisibile: boolean;
  readonly spessore: number;
  /** Scale bar in the corner (off in previews). */
  readonly barraDiScala?: boolean;
  /** Computed quantities to draw, and which (forces, resultant, accelerations). */
  readonly soluzione?: Soluzione;
  readonly grandezze: OpzioniGrandezze;
  /** Trail of the simulation, drawn under the objects. */
  /** Draws the trail of the trajectory (it keeps what it drew: see CacheScia). */
  readonly scia?: ((p: Pennello, colore: string) => void) | null;
}

function disegnaGriglia(p: Pennello): void {
  const { ctx, camera, colori } = p;
  const { passo, passoForte } = griglia(camera.scala);
  const r = riquadroVisibile(camera);
  const xs = linee(r.min.x, r.max.x, passo);
  const ys = linee(r.min.y, r.max.y, passo);
  for (const forte of [false, true]) {
    ctx.beginPath();
    for (const k of xs) {
      if (eForte(k, passo, passoForte) !== forte) continue;
      const x = Math.round(mondoASchermo(camera, { x: k * passo, y: 0 }).x) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, camera.altezza);
    }
    for (const k of ys) {
      if (eForte(k, passo, passoForte) !== forte) continue;
      const y = Math.round(mondoASchermo(camera, { x: 0, y: k * passo }).y) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(camera.larghezza, y);
    }
    ctx.strokeStyle = forte ? colori.grigliaForte : colori.griglia;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function disegnaBarraDiScala(p: Pennello): void {
  const { ctx, camera, colori } = p;
  const { lunghezza, px } = barraDiScala(camera.scala, 110 * p.spessore);
  const x = 16;
  const y = camera.altezza - 16;
  const testo = formatta(lunghezza, 'lunghezza').testo;
  ctx.font = `${Math.round(12 * p.spessore)}px ${colori.fontMono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  const larghezzaTesto = ctx.measureText(testo).width;
  ctx.fillStyle = colori.fondo;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x - 6, y - 24 * p.spessore, Math.max(px, larghezzaTesto) + 12, 30 * p.spessore);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = colori.inchiostro;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x, y);
  ctx.lineTo(x + px, y);
  ctx.lineTo(x + px, y - 6);
  ctx.stroke();
  ctx.fillStyle = colori.inchiostro;
  ctx.fillText(testo, x, y - 8);
}

function contornoSelezione(p: Pennello, o: Oggetto, oggetti: readonly Oggetto[]): void {
  const { ctx, camera, colori } = p;
  ctx.strokeStyle = colori.selezione;
  ctx.lineWidth = 2 * p.spessore;
  ctx.setLineDash([]);
  if (o.tipo === 'testo' || o.tipo === 'tratto') {
    // a dashed box around free-hand strokes and texts reads better than a doubled outline
    const b = riquadro(o, camera.scala, oggetti);
    if (!b) return;
    const a = mondoASchermo(camera, { x: b.min.x, y: b.max.y });
    const c = mondoASchermo(camera, { x: b.max.x, y: b.min.y });
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(a.x - 4, a.y - 4, c.x - a.x + 8, c.y - a.y + 8);
    ctx.setLineDash([]);
    return;
  }
  ctx.beginPath();
  percorso(p, o, oggetti);
  ctx.globalAlpha = 0.9;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function disegnaManiglie(p: Pennello, o: Oggetto): void {
  const { ctx, colori } = p;
  for (const m of maniglie(o, p.camera, p.spessore)) {
    ctx.strokeStyle = colori.selezione;
    ctx.fillStyle = colori.fondo;
    if (m.tipo === 'rotazione') {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(m.base.x, m.base.y);
      ctx.lineTo(m.punto.x, m.punto.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.punto.x, m.punto.y, 7 * p.spessore, 0, 2 * Math.PI);
    } else {
      // shape handles are squares, the rotation handle is round: two different gestures
      const l = 6 * p.spessore;
      ctx.beginPath();
      ctx.rect(m.punto.x - l, m.punto.y - l, 2 * l, 2 * l);
    }
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** Draws the whole board into `ctx` (already scaled for devicePixelRatio). */
export function disegnaLavagna(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  colori: Colori,
  scena: Scena,
  s: Sovrapposizioni,
): void {
  const p: Pennello = { ctx, camera, colori, spessore: s.spessore };
  ctx.fillStyle = colori.fondo;
  ctx.fillRect(0, 0, camera.larghezza, camera.altezza);
  if (s.grigliaVisibile) disegnaGriglia(p);
  if (s.scia) s.scia(p, colori.inchiostroTenue);

  for (const o of scena.oggetti) {
    if (o.tipo === 'forza') continue;
    if (isCollegamento(o)) disegnaCollegamento(p, o, scena.oggetti);
    else disegnaOggetto(p, o);
  }
  if (s.soluzione) disegnaGrandezze(p, scena, s.soluzione, s.grandezze);
  for (const o of scena.oggetti) if (o.tipo === 'forza') disegnaForzaApplicata(p, o, scena.oggetti);

  const selezionati = scena.oggetti.filter((o) => s.selezione.has(o.id));
  for (const o of selezionati) contornoSelezione(p, o, scena.oggetti);
  const [solo] = selezionati;
  if (solo && selezionati.length === 1) disegnaManiglie(p, solo);

  if (s.tratto && s.tratto.punti.length > 0) {
    ctx.beginPath();
    s.tratto.punti.forEach((q, i) => {
      const v = mondoASchermo(camera, q);
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.strokeStyle = s.tratto.colore;
    ctx.lineWidth = s.tratto.spessore * s.spessore;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  const guida = s.guida ? scena.oggetti.find((o) => o.id === s.guida) : undefined;
  if (guida) {
    ctx.strokeStyle = colori.selezione;
    ctx.lineWidth = 3 * s.spessore;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    percorso(p, guida, scena.oggetti);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (s.legame) {
    // the link as it will be once let go, a little faded, and a ring on each end the magnet holds
    ctx.globalAlpha = 0.75;
    disegnaCollegamento(p, s.legame.collegamento, scena.oggetti);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colori.selezione;
    ctx.lineWidth = 2;
    for (const q of s.legame.calamite) {
      const v = mondoASchermo(camera, q);
      ctx.beginPath();
      ctx.arc(v.x, v.y, 7 * s.spessore, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }

  if (s.rettangolo) {
    const { a, b } = s.rettangolo;
    ctx.fillStyle = colori.selezione;
    ctx.globalAlpha = 0.08;
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colori.selezione;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(a.x + 0.5, a.y + 0.5, b.x - a.x, b.y - a.y);
    ctx.setLineDash([]);
  }

  if (s.barraDiScala !== false) disegnaBarraDiScala(p);
}
