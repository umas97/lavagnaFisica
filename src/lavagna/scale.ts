// Scales of the arrows (SPEC §8.2): one per kind of quantity, automatic by default, in grid
// squares, so the legend can say «1 quadretto = 10 N». The largest arrow is about three squares.
// The automatic scale moves in 1-2-5 steps, so an arrow can jump longer while its quantity
// shrinks: the scale can be locked, and then arrows stay proportional to what they show.
import type { Soluzione } from '../fisica/soluzione';
import { passo125 } from './griglia';

export interface ScaleFrecce {
  /** Newtons per grid square. */
  readonly forza: number;
  /** m/s² per grid square. */
  readonly accelerazione: number;
}

const QUADRETTI_MAX = 3;

/** The automatic scales; null for a kind with no arrow to measure it by (all zero). */
function scaleAutomatiche(s: Soluzione): { forza: number | null; accelerazione: number | null } {
  let fMax = 0;
  for (const f of s.forze) fMax = Math.max(fMax, Math.hypot(f.vettore.x, f.vettore.y));
  let aMax = 0;
  for (const c of s.corpi.values()) aMax = Math.max(aMax, Math.hypot(c.accelerazione.x, c.accelerazione.y));
  return {
    forza: fMax > 0 ? passo125(fMax / QUADRETTI_MAX) : null,
    accelerazione: aMax > 0 ? passo125(aMax / QUADRETTI_MAX) : null,
  };
}

/**
 * Scales kept while locked, for one document and one set of bodies; a kind is fixed at its first
 * nonzero arrow. Changing a value (an angle, a mass) keeps them; adding or removing a body starts
 * again, or a scene built one body at a time would keep the scale of its first body.
 */
let bloccate: { chiave: string; forza: number | null; accelerazione: number | null } | null = null;

/**
 * The scales to draw with. `blocco` is null for the automatic scales, or a key (the document id)
 * while the scale is locked (the default): the scales of the first drawing are kept.
 */
export function scaleFrecce(s: Soluzione, blocco: string | null = null): ScaleFrecce {
  const auto = scaleAutomatiche(s);
  if (blocco === null) bloccate = null;
  // an invalid solution measures nothing: it neither fixes a scale nor starts one again
  else if (s.valida) {
    const chiave = `${blocco}|${[...s.corpi.keys()].sort().join(',')}`;
    if (bloccate?.chiave !== chiave) bloccate = { chiave, forza: null, accelerazione: null };
    bloccate.forza ??= auto.forza;
    bloccate.accelerazione ??= auto.accelerazione;
  }
  const mie = blocco !== null && bloccate?.chiave.startsWith(`${blocco}|`) ? bloccate : null;
  return {
    forza: mie?.forza ?? auto.forza ?? 1,
    accelerazione: mie?.accelerazione ?? auto.accelerazione ?? 1,
  };
}

/** The last scale drawn: the applied-force arrows are picked where they are drawn. */
let ultima: { pxPerNewton: number } = { pxPerNewton: 0 };
export const pxPerNewton = (): number => ultima.pxPerNewton;
export function ricordaScala(pxPerN: number): void {
  ultima = { pxPerNewton: pxPerN };
}
