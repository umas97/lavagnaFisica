// Scales of the arrows (SPEC §8.2): one per kind of quantity, automatic by default, in grid
// squares, so the legend can say «1 quadretto = 10 N». The largest arrow is about three squares.
import type { Soluzione } from '../fisica/soluzione';
import { passo125 } from './griglia';

export interface ScaleFrecce {
  /** Newtons per grid square. */
  readonly forza: number;
  /** m/s² per grid square. */
  readonly accelerazione: number;
}

const QUADRETTI_MAX = 3;

export function scaleFrecce(s: Soluzione): ScaleFrecce {
  let fMax = 0;
  for (const f of s.forze) fMax = Math.max(fMax, Math.hypot(f.vettore.x, f.vettore.y));
  let aMax = 0;
  for (const c of s.corpi.values()) aMax = Math.max(aMax, Math.hypot(c.accelerazione.x, c.accelerazione.y));
  return {
    forza: fMax > 0 ? passo125(fMax / QUADRETTI_MAX) : 1,
    accelerazione: aMax > 0 ? passo125(aMax / QUADRETTI_MAX) : 1,
  };
}

/** The last scale drawn: the applied-force arrows are picked where they are drawn. */
let ultima: { pxPerNewton: number } = { pxPerNewton: 0 };
export const pxPerNewton = (): number => ultima.pxPerNewton;
export function ricordaScala(pxPerN: number): void {
  ultima = { pxPerNewton: pxPerN };
}
