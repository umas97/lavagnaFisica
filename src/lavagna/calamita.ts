// The magnet of the link tools: where the end of a rope, spring or rod (or the centre of a pulley)
// goes when the pointer is near something. On a body it is its centre of mass (Phase 2: links act
// there); on a surface it is a corner (top of the plane or of the wall, ends of a segment or of a
// guide) when one is near, else the nearest point of its outline. The attachment is stored in the
// surface's frame, so it stays on the surface when that is moved, turned or resized.
import { indice, inLocale, riferimento } from '../fisica/geometria/agganci';
import { verticiPiano } from '../fisica/geometria/sagome';
import type { Aggancio } from '../fisica/modello/collegamenti';
import { isCorpo, type Oggetto } from '../fisica/modello/scena';
import type { Superficie } from '../fisica/modello/superfici';
import type { Vec2 } from '../fisica/modello/vettore';
import { distanzaPx } from './forme';

/** Within this distance (CSS px) of a body or a surface the end jumps onto it. */
export const SOGLIA_CALAMITA_PX = 20;
/** Within this distance (CSS px) of a corner of a surface the end jumps onto the corner. */
const SOGLIA_SPIGOLO_PX = 18;
/** At equal distance a body wins over the surface it rests on. */
const VANTAGGIO_CORPO_PX = 4;

export interface Calamita {
  readonly aggancio: Aggancio;
  /** Where the end goes, in the world. */
  readonly punto: Vec2;
  /** The object it hangs on (highlighted while drawing). */
  readonly su: string;
}

/** Nearest point to `p` on the segment a–b. */
function suSegmento(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const e = { x: b.x - a.x, y: b.y - a.y };
  const l2 = e.x * e.x + e.y * e.y;
  const u = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * e.x + (p.y - a.y) * e.y) / l2));
  return { x: a.x + u * e.x, y: a.y + u * e.y };
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Corners worth snapping to, and the outline as segments (or the nearest point on it). */
function geometria(s: Superficie, p: Vec2): { spigoli: Vec2[]; vicino: Vec2 } {
  switch (s.tipo) {
    case 'suolo':
      return { spigoli: [], vicino: { x: p.x, y: s.quota } };
    case 'piano_inclinato': {
      const v = verticiPiano(s);
      const lati = [suSegmento(p, v[0], v[1]), suSegmento(p, v[1], v[2]), suSegmento(p, v[2], v[0])];
      return { spigoli: [...v], vicino: lati.reduce((m, q) => (dist(q, p) < dist(m, p) ? q : m)) };
    }
    case 'parete': {
      const cima = { x: s.posizione.x, y: s.posizione.y + s.altezza };
      return { spigoli: [cima, s.posizione], vicino: suSegmento(p, s.posizione, cima) };
    }
    case 'segmento':
      return { spigoli: [s.a, s.b], vicino: suSegmento(p, s.a, s.b) };
    case 'guida_circolare': {
      const punto = (t: number) => ({
        x: s.centro.x + s.raggio * Math.cos(t),
        y: s.centro.y + s.raggio * Math.sin(t),
      });
      const estremi = [punto(s.inizio), punto(s.fine)];
      // the angle of p, if it lies on the arc (counter-clockwise from inizio to fine)
      const giro = 2 * Math.PI;
      const ampiezza = (((s.fine - s.inizio) % giro) + giro) % giro || giro;
      const t = (((Math.atan2(p.y - s.centro.y, p.x - s.centro.x) - s.inizio) % giro) + giro) % giro;
      const vicino =
        t <= ampiezza
          ? punto(s.inizio + t)
          : dist(estremi[0]!, p) < dist(estremi[1]!, p)
            ? estremi[0]!
            : estremi[1]!;
      return { spigoli: estremi, vicino };
    }
  }
}

/**
 * What the end of a link drawn at world point `p` hangs on, or null if nothing is within reach.
 * `scala` is the camera's (px per world unit); objects in `escludi` are skipped.
 */
export function calamita(
  oggetti: readonly Oggetto[],
  p: Vec2,
  scala: number,
  escludi: ReadonlySet<string> = new Set(),
): Calamita | null {
  let migliore: Calamita | null = null;
  let punteggio = Infinity;
  const ix = indice(oggetti);
  // the topmost first: at equal distance it wins
  for (let i = oggetti.length - 1; i >= 0; i--) {
    const o = oggetti[i]!;
    if (escludi.has(o.id)) continue;
    if (isCorpo(o)) {
      const d = distanzaPx(o, p, scala, oggetti);
      if (d > SOGLIA_CALAMITA_PX) continue;
      const v = d - VANTAGGIO_CORPO_PX;
      if (v < punteggio) {
        punteggio = v;
        migliore = { aggancio: { corpo: o.id, punto: { x: 0, y: 0 } }, punto: o.posizione, su: o.id };
      }
      continue;
    }
    const s = ix.superfici.get(o.id);
    if (!s) continue;
    const g = geometria(s, p);
    const spigolo = g.spigoli.reduce<Vec2 | null>((m, q) => (m && dist(m, p) <= dist(q, p) ? m : q), null);
    let q: Vec2;
    let d: number;
    if (spigolo && dist(spigolo, p) * scala <= SOGLIA_SPIGOLO_PX) {
      q = spigolo;
      // a corner within reach beats the plain outline of the same surface
      d = Math.min(dist(g.vicino, p) * scala, dist(spigolo, p) * scala);
    } else {
      q = g.vicino;
      d = dist(q, p) * scala;
      // inside a filled surface (the plane) the pointer is on it: snap to its nearest side
      if (distanzaPx(o, p, scala, oggetti) === 0) d = 0;
    }
    if (d > SOGLIA_CALAMITA_PX || d >= punteggio) continue;
    punteggio = d;
    migliore = { aggancio: { corpo: o.id, punto: inLocale(riferimento(s), q) }, punto: q, su: o.id };
  }
  return migliore;
}
