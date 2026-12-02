// Impacts (SPEC §7.5). A touching contact whose bodies approach faster than a threshold is an
// impact, resolved with impulses and the coefficient of restitution e; slower, it just stops
// (a resting contact for §7.2). A rope snapping taut stops the stretching at once: a completely
// inelastic jerk along the rope (STATO.md decision 50).
//
// The impulse problem has the same form as the instantaneous one, with velocities for
// accelerations: M Δv = JᵀΛ, J Δv + c ≥ 0, Λ ≥ 0, complementary, with c = (1 + e)·J v for the
// impacting contact (afterwards J v′ ≥ −e J v) and c = J v for what must not start approaching:
// rods, taut ropes, contacts with fixed surfaces. So the same exact solver gives the impulses,
// friction included (tangential impulse bounded by μ). Simultaneous impacts between bodies (the
// Newton's cradle) are resolved one pair at a time, in the order of their keys: deterministic.
import { assembla, type Sistema } from '../sistema/assembla';
import { risolviIstante, type Vincolo } from '../solutore/istantaneo';
import { cinetica, conVettori, istante, vettori, type StatoSimulazione } from './stato';

/** Approach speed above which a contact bounces, m/s at the laboratory scale (SPEC §7.5). */
export const SOGLIA_URTO = 1e-3;
const MAX_URTI = 256;
/** Approach rates below this (per metre of scene, per second) are rounding: not an impact. */
const MINIMO = 1e-10;

export interface Urto {
  readonly t: number;
  /** Key of the contact or rope ("c:A|B", "f:o7"). */
  readonly chiave: string;
  /** True for a bounce with restitution, false for a contact that just stops or a rope jerk. */
  readonly elastico: boolean;
}

const prodotto = (r: readonly number[], v: readonly number[]) => r.reduce((s, x, i) => s + x * v[i]!, 0);

/** Approach rates of the touching unilateral constraints, < 0 when approaching. */
function avvicinamenti(sis: Sistema, v: readonly number[], soglia: number): number[] {
  const out: number[] = [];
  sis.vincoli.forEach((c, k) => {
    if (!c.unilaterale || sis.scarti[k]! > sogliaContatto(sis)) return;
    if (prodotto(c.j, v) < -soglia) out.push(k);
  });
  return out;
}

const sogliaContatto = (sis: Sistema) => 1e-7 * sis.scalaLunghezza;

/** Applies the impulses of the constraints `urtanti` (with their c) plus the passive ones. */
function impulso(sis: Sistema, v: number[], urtanti: readonly { k: number; e: number }[]): number[] {
  const scelti = new Map(urtanti.map((u) => [u.k, u.e]));
  const vincoli: Vincolo[] = [];
  let scala = 0;
  sis.vincoli.forEach((c, k) => {
    const jv = prodotto(c.j, v);
    const e = scelti.get(k);
    const o = sis.origini[k]!;
    if (e !== undefined) {
      const mu = o.tipo === 'contatto' ? o.mu : 0;
      vincoli.push({
        j: c.j,
        c: (1 + e) * jv,
        unilaterale: true,
        attrito:
          c.attrito && mu > 0
            ? { jt: c.attrito.jt, ct: prodotto(c.attrito.jt, v), muS: mu, muK: mu, scivolando: 0 }
            : null,
      });
      scala = Math.max(scala, Math.abs(jv));
      return;
    }
    // passive: rods and taut ropes keep holding, fixed surfaces keep supporting
    const passivo =
      !c.unilaterale ||
      o.tipo === 'fune' ||
      (o.tipo === 'contatto' && o.b === null && sis.scarti[k]! <= sogliaContatto(sis));
    if (passivo) vincoli.push({ j: c.j, c: jv, unilaterale: c.unilaterale, attrito: null });
  });
  const massaMax = Math.max(...sis.massaInversa.filter((w) => w > 0).map((w) => 1 / w), 1e-300);
  const esito = risolviIstante({
    massaInversa: sis.massaInversa,
    forze: new Array<number>(sis.n).fill(0),
    vincoli,
    scalaForza: Math.max(massaMax * scala, 1e-300),
    scalaAccelerazione: Math.max(scala, 1e-300),
  });
  return v.map((x, i) => x + esito.accelerazione[i]!);
}

/**
 * Resolves every impact of the state: returns the state after the impulses, with the kinetic
 * energy lost added to the dissipated one, and the list of impacts.
 */
export function risolviUrti(s: StatoSimulazione): { stato: StatoSimulazione; urti: Urto[] } {
  const sis = assembla(s.scena, istante(s));
  const { q, v: v0 } = vettori(sis);
  const minimo = MINIMO * sis.scalaLunghezza;
  let v = v0;
  const urti: Urto[] = [];
  const ordine = (a: number, b: number) => (sis.chiavi[a]! < sis.chiavi[b]! ? -1 : 1);
  for (let giro = 0; giro < MAX_URTI; giro++) {
    const k = avvicinamenti(sis, v, minimo).sort(ordine)[0];
    if (k === undefined) break;
    const o = sis.origini[k]!;
    const vn = -prodotto(sis.vincoli[k]!.j, v);
    const elastico = o.tipo === 'contatto' && vn > SOGLIA_URTO && o.restituzione > 0;
    const e = elastico && o.tipo === 'contatto' ? o.restituzione : 0;
    v = impulso(sis, v, [{ k, e }]);
    urti.push({ t: s.t, chiave: sis.chiavi[k]!, elastico });
  }
  // what is still approaching after many rounds (a stack hit from above) stops all together
  const restanti = avvicinamenti(sis, v, minimo);
  if (restanti.length > 0)
    v = impulso(
      sis,
      v,
      restanti.map((k) => ({ k, e: 0 })),
    );
  if (urti.length === 0 && restanti.length === 0) return { stato: s, urti };
  const persa = Math.max(0, cinetica(sis, v0) - cinetica(sis, v));
  const stato = conVettori(s, sis, q, v);
  return { stato: { ...stato, dissipata: s.dissipata + persa }, urti };
}

/** True if some touching contact or taut rope is approaching (an impact to resolve first). */
export function ciSonoUrti(sis: Sistema): boolean {
  const { v } = vettori(sis);
  return avvicinamenti(sis, v, MINIMO * sis.scalaLunghezza).length > 0;
}
