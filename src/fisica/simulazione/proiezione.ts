// After every step the constraints are projected back (SPEC §7.4): positions so that rods keep
// their length, taut ropes theirs and pressed contacts touch; velocities so that the same
// constraints have zero rate (and sticking contacts zero sliding). The correction is the smallest
// in the metric of the masses, Δq = −M⁻¹Jᵀ(JM⁻¹Jᵀ)⁺g, so it does not create momentum.
import type { Sistema } from '../sistema/assembla';
import { minimiQuadrati } from '../solutore/algebra';
import type { Modo } from '../solutore/istantaneo';
import { conVettori, istante, vettori, type StatoSimulazione } from './stato';
import { assembla } from '../sistema/assembla';

/** Constraint drift kept below this fraction of the size of the bodies (SPEC §18.2 test 27). */
const PRECISIONE = 1e-13;

/**
 * Which constraints the projection enforces: of those known at the start of the step (the keys of
 * `modi`), the bilateral ones, the active unilateral ones and the overlapping ones. A contact that
 * was not there is an event (an impact), never something to project away.
 */
function daImporre(sis: Sistema, modi: ReadonlyMap<string, Modo>): number[] {
  const righe: number[] = [];
  sis.vincoli.forEach((v, k) => {
    const modo = modi.get(sis.chiavi[k]!);
    if (modo === undefined) return;
    if (!v.unilaterale || modo !== 0 || sis.scarti[k]! < 0) righe.push(k);
  });
  return righe;
}

/** Δ = −M⁻¹Jᵀ(JM⁻¹Jᵀ)⁺ e: the smallest correction that removes the errors e along the rows j. */
function correzione(w: readonly number[], j: readonly (readonly number[])[], e: readonly number[]): number[] {
  const a = j.map((ri) => j.map((rj) => ri.reduce((s, x, i) => s + x * w[i]! * rj[i]!, 0)));
  const mu = minimiQuadrati(a, e, j.length).x;
  return w.map((wi, i) => -wi * j.reduce((s, r, q) => s + r[i]! * mu[q]!, 0));
}

/**
 * Projects positions, then velocities. `modi` are the modes of the constraints by key, as the
 * solver chose them at the end of the step; a sticking contact (1 with friction) also has zero
 * sliding velocity.
 */
export function proietta(s: StatoSimulazione, modi: ReadonlyMap<string, Modo>): StatoSimulazione {
  if (modi.size === 0) return s;
  const tenuti = new Set([...modi].filter(([, m]) => m !== 0).map(([k]) => k));
  const assembla_ = (x: StatoSimulazione) => assembla(x.scena, { ...istante(x), tenuti });
  let stato = s;
  let sis = assembla_(stato);
  for (let giro = 0; giro < 6; giro++) {
    const righe = daImporre(sis, modi);
    const e = righe.map((k) => {
      const g = sis.scarti[k]!;
      // an inactive overlapping contact only needs to come out, not to touch
      return sis.vincoli[k]!.unilaterale && (modi.get(sis.chiavi[k]!) ?? 0) === 0 ? Math.min(g, 0) : g;
    });
    if (e.every((x) => Math.abs(x) <= PRECISIONE * sis.scalaLunghezza)) break;
    const dq = correzione(
      sis.massaInversa,
      righe.map((k) => sis.vincoli[k]!.j),
      e,
    );
    const { q, v } = vettori(sis);
    stato = conVettori(
      stato,
      sis,
      q.map((x, i) => x + dq[i]!),
      v,
    );
    sis = assembla_(stato);
  }

  const righe: (readonly number[])[] = [];
  for (const k of daImporre(sis, modi)) {
    const v = sis.vincoli[k]!;
    const modo = modi.get(sis.chiavi[k]!) ?? 0;
    // an inactive overlapping contact keeps its velocity: only its position was wrong
    if (v.unilaterale && modo === 0) continue;
    righe.push(v.j);
    if (v.attrito && modo === 1) righe.push(v.attrito.jt);
  }
  if (righe.length === 0) return stato;
  const { q, v } = vettori(sis);
  const jv = righe.map((r) => r.reduce((acc, x, i) => acc + x * v[i]!, 0));
  const dv = correzione(sis.massaInversa, righe, jv);
  return conVettori(
    stato,
    sis,
    q,
    v.map((x, i) => x + dv[i]!),
  );
}
