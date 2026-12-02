// Where links are attached in the world (SPEC §6.3). Pure geometry, shared by the solver and the
// renderer: a link drawn on the board is exactly the one the solver uses.
//
// An attachment hangs on a body (point in the body frame), on a surface (point in the surface's
// own frame, see `riferimento`), or on the world (`corpo` null). A point on a surface follows it
// when the surface is moved, turned or resized: the pulley at the top of an inclined plane stays at
// the top when the angle changes. For the solver a fixed surface is the world, a movable wedge is a
// body like the others.
import type { Aggancio, Carrucola } from '../modello/collegamenti';
import type { Corpo } from '../modello/corpi';
import { isCorpo, isSuperficie, type Oggetto } from '../modello/scena';
import type { Superficie } from '../modello/superfici';
import { ruota, type Vec2 } from '../modello/vettore';
import { verticiPiano } from './sagome';

export interface Indice {
  readonly corpi: ReadonlyMap<string, Corpo>;
  readonly carrucole: ReadonlyMap<string, Carrucola>;
  /** Surfaces that links can hang on. */
  readonly superfici: ReadonlyMap<string, Superficie>;
}

const cache = new WeakMap<readonly Oggetto[], Indice>();

/** Bodies, pulleys and surfaces by id. Cached per array: Immer gives a new array on every change. */
export function indice(oggetti: readonly Oggetto[]): Indice {
  let i = cache.get(oggetti);
  if (!i) {
    const corpi = new Map<string, Corpo>();
    const carrucole = new Map<string, Carrucola>();
    const superfici = new Map<string, Superficie>();
    for (const o of oggetti) {
      if (isCorpo(o)) corpi.set(o.id, o);
      else if (o.tipo === 'carrucola') carrucole.set(o.id, o);
      else if (isSuperficie(o)) superfici.set(o.id, o);
    }
    i = { corpi, carrucole, superfici };
    cache.set(oggetti, i);
  }
  return i;
}

/** An affine frame: world = origine + x·ex + y·ey. */
export interface Riferimento {
  readonly origine: Vec2;
  readonly ex: Vec2;
  readonly ey: Vec2;
}

const sinistra = (v: Vec2): Vec2 => ({ x: -v.y, y: v.x });

/**
 * The frame of a surface, scaled with its shape so that a point keeps its place on it: the
 * inclined plane's goes from the foot along the base and up its vertical side (the top is (1, 1)),
 * the wall's along its height (the top is (0, 1)), the segment's along it, the guide's by its
 * radius. Degenerate shapes fall back to a plain frame in the same origin.
 */
export function riferimento(s: Superficie): Riferimento {
  let r: Riferimento;
  switch (s.tipo) {
    case 'suolo':
      return { origine: { x: 0, y: s.quota }, ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 } };
    case 'piano_inclinato': {
      const [piede, cima, retto] = verticiPiano(s);
      r = {
        origine: piede,
        ex: { x: retto.x - piede.x, y: retto.y - piede.y },
        ey: { x: cima.x - retto.x, y: cima.y - retto.y },
      };
      break;
    }
    case 'parete':
      r = {
        origine: s.posizione,
        ex: { x: s.lato === 'destra' ? 1 : -1, y: 0 },
        ey: { x: 0, y: s.altezza },
      };
      break;
    case 'segmento': {
      const ex = { x: s.b.x - s.a.x, y: s.b.y - s.a.y };
      r = { origine: s.a, ex, ey: sinistra(ex) };
      break;
    }
    case 'guida_circolare':
      r = { origine: s.centro, ex: { x: s.raggio, y: 0 }, ey: { x: 0, y: s.raggio } };
      break;
  }
  const det = r.ex.x * r.ey.y - r.ex.y * r.ey.x;
  const scala = Math.max(Math.hypot(r.ex.x, r.ex.y), Math.hypot(r.ey.x, r.ey.y));
  if (!(Math.abs(det) > 1e-12 * scala * scala))
    return { origine: r.origine, ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 } };
  return r;
}

export function inMondo(r: Riferimento, p: Vec2): Vec2 {
  return {
    x: r.origine.x + p.x * r.ex.x + p.y * r.ey.x,
    y: r.origine.y + p.x * r.ex.y + p.y * r.ey.y,
  };
}

export function inLocale(r: Riferimento, q: Vec2): Vec2 {
  const d = { x: q.x - r.origine.x, y: q.y - r.origine.y };
  const det = r.ex.x * r.ey.y - r.ex.y * r.ey.x;
  return {
    x: (d.x * r.ey.y - d.y * r.ey.x) / det,
    y: (r.ex.x * d.y - r.ex.y * d.x) / det,
  };
}

/** World point of an attachment, or null if what it hangs on is missing. */
export function puntoAggancio(ix: Indice, a: Aggancio): Vec2 | null {
  if (a.corpo === null) return a.punto;
  const c = ix.corpi.get(a.corpo);
  if (c) {
    const r = ruota(a.punto, c.angolo);
    return { x: c.posizione.x + r.x, y: c.posizione.y + r.y };
  }
  const s = ix.superfici.get(a.corpo);
  return s ? inMondo(riferimento(s), a.punto) : null;
}
