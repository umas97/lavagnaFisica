// Outlines of bodies and surfaces in world coordinates (SPEC §6.1, §6.2). The same functions draw
// the board and feed the contact geometry of the solver, so what is drawn is what is solved.
import type { Corpo } from '../modello/corpi';
import type { Oggetto } from '../modello/scena';
import { ruota, type Vec2 } from '../modello/vettore';

const piu = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });

/** Vertices of a w×h rectangle centred in `c` and rotated by `angolo`, counter-clockwise. */
export function rettangolo(c: Vec2, w: number, h: number, angolo: number): Vec2[] {
  return [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ].map((v) => piu(c, ruota(v, angolo)));
}

/** Ends of a rod. */
export function estremiAsta(c: Corpo & { tipo: 'asta' }): [Vec2, Vec2] {
  const mezza = ruota({ x: c.lunghezza / 2, y: 0 }, c.angolo);
  return [{ x: c.posizione.x - mezza.x, y: c.posizione.y - mezza.y }, piu(c.posizione, mezza)];
}

/** Vertices of an inclined plane: foot, top of the slope, right angle. */
export function verticiPiano(o: Oggetto & { tipo: 'piano_inclinato' }): [Vec2, Vec2, Vec2] {
  const s = o.verso === 'destra' ? 1 : -1;
  const base = o.lunghezza * Math.cos(o.angolo);
  const altezza = o.lunghezza * Math.sin(o.angolo);
  const piede = o.posizione;
  return [piede, { x: piede.x + s * base, y: piede.y + altezza }, { x: piede.x + s * base, y: piede.y }];
}

/** Vertices of a polygon body in the world. */
export function verticiPoligono(c: Corpo & { tipo: 'poligono' }): Vec2[] {
  return c.vertici.map((v) => piu(c.posizione, ruota(v, c.angolo)));
}

/** Counter-clockwise copy of a convex polygon (the inclined plane rising left is clockwise). */
export function antiorario(punti: readonly Vec2[]): Vec2[] {
  let area = 0;
  for (let i = 0; i < punti.length; i++) {
    const a = punti[i]!;
    const b = punti[(i + 1) % punti.length]!;
    area += a.x * b.y - a.y * b.x;
  }
  return area >= 0 ? [...punti] : [...punti].reverse();
}
