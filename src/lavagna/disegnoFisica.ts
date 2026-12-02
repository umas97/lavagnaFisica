// Drawing of links (ropes, pulleys, springs, rods) and of the computed quantities: force arrows
// in scale with their labels, accelerations, the legend of the scales (SPEC §8.2). Colour is never
// the only cue: every arrow has its label, friction is dashed, the resultant is doubled.
import { indice, puntoAggancio } from '../fisica/geometria/agganci';
import { percorsoFune } from '../fisica/geometria/fune';
import type { Oggetto, Scena } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import type { Soluzione } from '../fisica/soluzione';
import { formatta } from '../formato/formatta';
import { mondoASchermo } from './camera';
import type { Pennello } from './disegnoOggetti';
import { etichette, type Etichetta } from './etichette';
import { griglia } from './griglia';
import { FRECCIA_FORZA_PX } from './forme';
import { pxPerNewton, ricordaScala, scaleFrecce } from './scale';

const s = (p: Pennello, q: Vec2) => mondoASchermo(p.camera, q);

/** Zig-zag of a spring between two screen points. */
function zigzag(p: Pennello, a: Vec2, b: Vec2): void {
  const { ctx } = p;
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1) return;
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const n = { x: -u.y, y: u.x };
  const spire = Math.max(4, Math.min(14, Math.round(l / 10)));
  const ampiezza = 6 * p.spessore;
  const tratto = Math.min(10, l * 0.1);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(a.x + u.x * tratto, a.y + u.y * tratto);
  for (let i = 0; i < spire; i++) {
    const t = tratto + ((i + 0.5) / spire) * (l - 2 * tratto);
    const k = i % 2 === 0 ? 1 : -1;
    ctx.lineTo(a.x + u.x * t + n.x * ampiezza * k, a.y + u.y * t + n.y * ampiezza * k);
  }
  ctx.lineTo(b.x - u.x * tratto, b.y - u.y * tratto);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function disegnaCollegamento(p: Pennello, o: Oggetto, oggetti: readonly Oggetto[]): void {
  const { ctx, colori } = p;
  const ix = indice(oggetti);
  ctx.strokeStyle = colori.inchiostro;
  ctx.fillStyle = colori.inchiostro;
  ctx.lineWidth = 1.5 * p.spessore;
  ctx.setLineDash([]);
  switch (o.tipo) {
    case 'molla':
    case 'asta_rigida': {
      const a = puntoAggancio(ix, o.a);
      const b = puntoAggancio(ix, o.b);
      if (!a || !b) return;
      const sa = s(p, a);
      const sb = s(p, b);
      if (o.tipo === 'molla') {
        ctx.strokeStyle = colori.forza.elastica;
        zigzag(p, sa, sb);
      } else {
        ctx.lineWidth = 2.5 * p.spessore;
        ctx.beginPath();
        ctx.moveTo(sa.x, sa.y);
        ctx.lineTo(sb.x, sb.y);
        ctx.stroke();
      }
      for (const q of [sa, sb]) {
        ctx.beginPath();
        ctx.arc(q.x, q.y, 3 * p.spessore, 0, 2 * Math.PI);
        ctx.fill();
      }
      return;
    }
    case 'carrucola': {
      const c = puntoAggancio(ix, o.centro);
      if (!c) return;
      const sc = s(p, c);
      const r = Math.max(4, o.raggio * p.camera.scala);
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = colori.superficie;
      ctx.fill();
      ctx.strokeStyle = colori.superficieBordo;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 2.5 * p.spessore, 0, 2 * Math.PI);
      ctx.fillStyle = colori.superficieBordo;
      ctx.fill();
      if (o.centro.corpo === null || !ix.corpi.has(o.centro.corpo)) {
        // a fixed pulley (in the world or on a surface) hangs from a short support
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(sc.x, sc.y - r - 8 * p.spessore);
        ctx.moveTo(sc.x - 8, sc.y - r - 8 * p.spessore);
        ctx.lineTo(sc.x + 8, sc.y - r - 8 * p.spessore);
        ctx.stroke();
      }
      return;
    }
    case 'fune': {
      const f = percorsoFune(o, ix);
      if (!f) return;
      ctx.strokeStyle = colori.inchiostro;
      ctx.lineWidth = 1.5 * p.spessore;
      ctx.beginPath();
      for (const t of f.tratti) {
        const a = s(p, t.da);
        const b = s(p, t.a);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      for (const a of f.archi) {
        const c = s(p, a.centro);
        const fine = a.inizio + a.senso * a.angolo;
        ctx.moveTo(
          c.x + a.raggio * p.camera.scala * Math.cos(a.inizio),
          c.y - a.raggio * p.camera.scala * Math.sin(a.inizio),
        );
        // world counter-clockwise is screen clockwise
        ctx.arc(c.x, c.y, a.raggio * p.camera.scala, -a.inizio, -fine, a.senso > 0);
      }
      ctx.stroke();
      return;
    }
    default:
  }
}

export function freccia(
  p: Pennello,
  da: Vec2,
  v: Vec2,
  colore: string,
  stile: 'pieno' | 'tratteggio' | 'doppio',
): Vec2 {
  const { ctx } = p;
  const e = { x: da.x + v.x, y: da.y + v.y };
  const l = Math.hypot(v.x, v.y);
  if (l < 1) return e;
  const ux = v.x / l;
  const uy = v.y / l;
  const punta = Math.min(12 * p.spessore, l * 0.45);
  ctx.strokeStyle = colore;
  ctx.fillStyle = colore;
  ctx.lineWidth = 2.5 * p.spessore;
  ctx.setLineDash(stile === 'tratteggio' ? [6 * p.spessore, 4 * p.spessore] : []);
  ctx.beginPath();
  if (stile === 'doppio') {
    const o = 2.5 * p.spessore;
    for (const k of [-1, 1]) {
      ctx.moveTo(da.x - uy * o * k, da.y + ux * o * k);
      ctx.lineTo(e.x - ux * punta * 0.8 - uy * o * k, e.y - uy * punta * 0.8 + ux * o * k);
    }
    ctx.lineWidth = 1.5 * p.spessore;
  } else {
    ctx.moveTo(da.x, da.y);
    ctx.lineTo(e.x - ux * punta * 0.8, e.y - uy * punta * 0.8);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(e.x, e.y);
  ctx.lineTo(e.x - ux * punta - uy * punta * 0.42, e.y - uy * punta + ux * punta * 0.42);
  ctx.lineTo(e.x - ux * punta + uy * punta * 0.42, e.y - uy * punta - ux * punta * 0.42);
  ctx.closePath();
  ctx.fill();
  return e;
}

/** Many arrows of one colour and style, drawn with one stroke and one fill (same look as `freccia`). */
function frecceInsieme(
  p: Pennello,
  frecce: readonly { da: Vec2; v: Vec2 }[],
  colore: string,
  tratteggio: boolean,
): void {
  const { ctx } = p;
  const aste = new Path2D();
  const punte = new Path2D();
  for (const { da, v } of frecce) {
    const l = Math.hypot(v.x, v.y);
    if (l < 1) continue;
    const ux = v.x / l;
    const uy = v.y / l;
    const e = { x: da.x + v.x, y: da.y + v.y };
    const punta = Math.min(12 * p.spessore, l * 0.45);
    aste.moveTo(da.x, da.y);
    aste.lineTo(e.x - ux * punta * 0.8, e.y - uy * punta * 0.8);
    punte.moveTo(e.x, e.y);
    punte.lineTo(e.x - ux * punta - uy * punta * 0.42, e.y - uy * punta + ux * punta * 0.42);
    punte.lineTo(e.x - ux * punta + uy * punta * 0.42, e.y - uy * punta - ux * punta * 0.42);
    punte.closePath();
  }
  ctx.strokeStyle = colore;
  ctx.fillStyle = colore;
  ctx.lineWidth = 2.5 * p.spessore;
  // square ends: the head covers the tip, and round caps cost on hundreds of strokes
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.setLineDash(tratteggio ? [6 * p.spessore, 4 * p.spessore] : []);
  ctx.stroke(aste);
  ctx.setLineDash([]);
  ctx.fill(punte);
}

/** Text widths by font and text: labels repeat every frame, measuring them is the slow part. */
const larghezze = new Map<string, number>();
function larghezza(ctx: CanvasRenderingContext2D, font: string, testo: string): number {
  const k = `${font}|${testo}`;
  let w = larghezze.get(k);
  if (w === undefined) {
    ctx.font = font;
    w = ctx.measureText(testo).width;
    if (larghezze.size > 5000) larghezze.clear();
    larghezze.set(k, w);
  }
  return w;
}

export function etichetta(
  p: Pennello,
  e: Etichetta,
  dove: Vec2,
  direzione: Vec2,
  colore: string,
  dubbia: boolean,
): void {
  const { ctx, colori } = p;
  const grande = Math.round(15 * p.spessore);
  const piccolo = Math.round(11 * p.spessore);
  const l = Math.hypot(direzione.x, direzione.y) || 1;
  const x = dove.x + (direzione.x / l) * 12 * p.spessore;
  const y = dove.y + (direzione.y / l) * 12 * p.spessore;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const ws = larghezza(ctx, `600 italic ${grande}px ${colori.fontTesto}`, e.simbolo);
  const wp = e.pedice ? larghezza(ctx, `${piccolo}px ${colori.fontTesto}`, e.pedice) : 0;
  const coda = dubbia ? ' ?' : '';
  const wc = coda ? larghezza(ctx, `600 ${grande}px ${colori.fontTesto}`, coda) : 0;
  const w = ws + wp + wc;
  const x0 = x - (direzione.x < -0.3 * l ? w : direzione.x > 0.3 * l ? 0 : w / 2);
  // a halo keeps the label readable over grid and shapes
  ctx.fillStyle = colori.fondo;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(x0 - 2, y - grande * 0.6, w + 4, grande * 1.3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = colore;
  ctx.font = `600 italic ${grande}px ${colori.fontTesto}`;
  ctx.fillText(e.simbolo, x0, y);
  if (e.pedice) {
    ctx.font = `${piccolo}px ${colori.fontTesto}`;
    ctx.fillText(e.pedice, x0 + ws, y + grande * 0.3);
  }
  if (coda) {
    ctx.font = `600 ${grande}px ${colori.fontTesto}`;
    ctx.fillText(coda, x0 + ws + wp, y);
  }
}

/** Beyond this many arrows on screen the labels would overlap into a blur: arrows only. */
const MAX_ETICHETTE = 120;
/** An arrow shorter than this (CSS px) has no room for a readable label. */
const LUNGHEZZA_MIN_ETICHETTA = 14;

export interface OpzioniGrandezze {
  readonly forze: boolean;
  readonly risultante: boolean;
  readonly accelerazioni: boolean;
  /** Locked arrow scales: the document id they belong to, or null for automatic scales. */
  readonly scalaBloccata: string | null;
}

/** Force and acceleration arrows of the solution, and their legend. */
export function disegnaGrandezze(p: Pennello, scena: Scena, sol: Soluzione, o: OpzioniGrandezze): void {
  const { camera, colori } = p;
  const quadretto = griglia(camera.scala).passo * camera.scala;
  const scale = scaleFrecce(sol, o.scalaBloccata);
  const pxN = quadretto / scale.forza;
  ricordaScala(pxN);
  if (!sol.valida) return;
  const nomi = etichette(scena, sol);
  let forze = false;
  if (o.forze) {
    // level of detail: arrows off screen are skipped; labels only where they can be read (long
    // enough arrows, and not a crowd of hundreds when the whole of a big scene is in view)
    const visibili: { i: number; da: Vec2; v: Vec2 }[] = [];
    sol.forze.forEach((f, i) => {
      // applied forces are objects of the scene: drawn with them (disegnaForzaApplicata)
      if (f.tipo === 'applicata') return;
      const v = { x: f.vettore.x * pxN, y: -f.vettore.y * pxN };
      if (Math.hypot(v.x, v.y) < 0.5) return;
      forze = true;
      const da = s(p, f.punto);
      const fuori =
        Math.max(da.x, da.x + v.x) < -40 ||
        Math.min(da.x, da.x + v.x) > camera.larghezza + 40 ||
        Math.max(da.y, da.y + v.y) < -40 ||
        Math.min(da.y, da.y + v.y) > camera.altezza + 40;
      if (!fuori) visibili.push({ i, da, v });
    });
    const conEtichette = visibili.length <= MAX_ETICHETTE;
    // arrows of the same colour and style go in one path: a few draw calls instead of hundreds
    const lotti = new Map<string, { colore: string; tratteggio: boolean; frecce: { da: Vec2; v: Vec2 }[] }>();
    for (const { i, da, v } of visibili) {
      const f = sol.forze[i]!;
      const tratteggio = f.tipo === 'attrito_statico' || f.tipo === 'attrito_dinamico';
      const colore = colori.forza[f.tipo];
      const k = `${colore}|${tratteggio}`;
      if (!lotti.has(k)) lotti.set(k, { colore, tratteggio, frecce: [] });
      lotti.get(k)!.frecce.push({ da, v });
    }
    for (const l of lotti.values()) frecceInsieme(p, l.frecce, l.colore, l.tratteggio);
    if (conEtichette) {
      for (const { i, da, v } of visibili) {
        if (Math.hypot(v.x, v.y) < LUNGHEZZA_MIN_ETICHETTA) continue;
        const f = sol.forze[i]!;
        etichetta(
          p,
          nomi[i]!,
          { x: da.x + v.x, y: da.y + v.y },
          v,
          colori.forza[f.tipo],
          f.esattezza === 'indeterminata',
        );
      }
    }
  }
  if (o.risultante) {
    for (const [id, c] of sol.corpi) {
      if (c.fisso) continue;
      const tot = sol.forze
        .filter((f) => f.corpo === id)
        .reduce((t, f) => ({ x: t.x + f.vettore.x, y: t.y + f.vettore.y }), { x: 0, y: 0 });
      const v = { x: tot.x * pxN, y: -tot.y * pxN };
      if (Math.hypot(v.x, v.y) < 0.5) continue;
      forze = true;
      const da = s(p, sol.forze.find((f) => f.corpo === id)?.punto ?? { x: 0, y: 0 });
      const e = freccia(p, da, v, colori.risultante, 'doppio');
      etichetta(p, { simbolo: 'ΣF', pedice: '' }, e, v, colori.risultante, false);
    }
  }
  let accelerazioni = false;
  if (o.accelerazioni) {
    const pxA = quadretto / scale.accelerazione;
    // the centre of each body, from its first force (every body has at least its weight)
    const centri = new Map<string, Vec2>();
    for (const f of sol.forze) if (!centri.has(f.corpo)) centri.set(f.corpo, f.punto);
    const frecce: { da: Vec2; v: Vec2 }[] = [];
    for (const [id, c] of sol.corpi) {
      const v = { x: c.accelerazione.x * pxA, y: -c.accelerazione.y * pxA };
      if (c.fisso || Math.hypot(v.x, v.y) < 0.5) continue;
      accelerazioni = true;
      const centro = centri.get(id);
      if (!centro) continue;
      const da = s(p, centro);
      if (da.x < -60 || da.y < -60 || da.x > camera.larghezza + 60 || da.y > camera.altezza + 60) continue;
      frecce.push({ da, v });
    }
    frecceInsieme(p, frecce, colori.accelerazione, false);
    if (frecce.length <= MAX_ETICHETTE) {
      for (const { da, v } of frecce) {
        if (Math.hypot(v.x, v.y) < LUNGHEZZA_MIN_ETICHETTA) continue;
        etichetta(
          p,
          { simbolo: 'a', pedice: '' },
          { x: da.x + v.x, y: da.y + v.y },
          v,
          colori.accelerazione,
          false,
        );
      }
    }
  }
  legenda(
    p,
    forze ? scale.forza : null,
    accelerazioni ? scale.accelerazione : null,
    o.scalaBloccata !== null,
  );
}

/** «1 quadretto = 10 N», always visible when there are arrows (SPEC §8.2). */
function legenda(p: Pennello, forza: number | null, acc: number | null, fissa: boolean): void {
  const righe: string[] = [];
  if (fissa && (forza !== null || acc !== null)) righe.push('scala fissa');
  if (forza !== null) righe.push(`1 quadretto = ${formatta(forza, 'forza').testo}`);
  if (acc !== null) righe.push(`1 quadretto = ${formatta(acc, 'accelerazione').testo}`);
  if (righe.length === 0) return;
  const { ctx, colori, camera } = p;
  const h = Math.round(12 * p.spessore);
  ctx.font = `${h}px ${colori.fontMono}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  const w = Math.max(...righe.map((r) => ctx.measureText(r).width));
  const x = camera.larghezza - 16;
  let y = camera.altezza - 12;
  ctx.fillStyle = colori.fondo;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x - w - 8, y - righe.length * h * 1.5 - 6, w + 14, righe.length * h * 1.5 + 10);
  ctx.globalAlpha = 1;
  righe.reverse().forEach((r, i) => {
    ctx.fillStyle = i === 0 && acc !== null ? colori.accelerazione : colori.inchiostro;
    ctx.fillText(r, x, y);
    y -= h * 1.5;
  });
}

/** An applied force object: drawn in the scale of the forces, always (it is part of the scene). */
export function disegnaForzaApplicata(
  p: Pennello,
  o: Oggetto & { tipo: 'forza' },
  oggetti: readonly Oggetto[],
): void {
  const c = indice(oggetti).corpi.get(o.corpo);
  if (!c) return;
  const pxN = pxPerNewton();
  const l = pxN > 0 && o.modulo > 0 ? o.modulo * pxN : FRECCIA_FORZA_PX;
  const v = { x: l * Math.cos(o.angolo), y: -l * Math.sin(o.angolo) };
  const colore = p.colori.forza.applicata;
  const e = freccia(p, s(p, c.posizione), v, colore, 'pieno');
  etichetta(p, { simbolo: o.nome.slice(0, 1) || 'F', pedice: o.nome.slice(1) }, e, v, colore, false);
}
