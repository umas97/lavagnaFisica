// Evolution in time (SPEC §7.4). A fixed step dt, independent of the frame rate; each step is
// Velocity Verlet with the accelerations of the exact instantaneous solver:
//
//   q₁ = q₀ + v₀h + ½a₀h²,   v₁ = v₀ + ½(a₀ + a₁)h
//
// exact when the acceleration is constant (a parabola is the parabola, SPEC §18.1 test 12) and
// symplectic for conservative forces. a₁ is computed at q₁ with the predicted velocity v₀ + a₀h
// (the centripetal terms and the drag depend on it). Then the constraints are projected back.
//
// Events (a contact starting or ending, a rope going slack or taut, sticking ↔ slipping) change
// the set of active constraints: when the step ends with a different set, the first instant of the
// change is found by bisection on the step length, the step is split there and impacts are
// resolved. Step forces switch exactly at their instants. A body never moves more than a quarter
// of its size in one sub-step, so a fast disc cannot pass through a thin wall (test 28).
import type { Vec2 } from '../modello/vettore';
import { assembla, type Sistema } from '../sistema/assembla';
import { risolviIstante, type Esito, type Modo } from '../solutore/istantaneo';
import { istanteContatto } from './impatto';
import { proietta } from './proiezione';
import { conVettori, istante, vettori, type StatoSimulazione } from './stato';
import { ciSonoUrti, risolviUrti, type Urto } from './urti';

/** The fixed step at the laboratory scale, s (SPEC §7.4). */
export const DT_LABORATORIO = 1e-3;
/** Bisection stops when the event is located within this fraction of the step (SPEC §7.4). */
const PRECISIONE_EVENTO = 1e-9;
/** At most this many events inside one step; past it the step just ends (no Zeno loops). */
const MAX_EVENTI = 16;
/** Guesses of an impact's instant from the geometry before falling back to bisection. */
const MAX_STIME = 3;
/** A body moves at most this fraction of its size per sub-step. */
const FRAZIONE_SPOSTAMENTO = 0.25;

/** The state of a scene at an instant: the assembled system and its exact solution. */
export interface Valutazione {
  readonly sis: Sistema;
  readonly esito: Esito;
}

export function valuta(s: StatoSimulazione, tForze = s.t): Valutazione {
  const sis = assembla(s.scena, istante(s, tForze));
  const esito = risolviIstante({
    massaInversa: sis.massaInversa,
    forze: sis.forze,
    vincoli: sis.vincoli,
    scalaForza: sis.scalaForza,
    scalaAccelerazione: sis.scalaAccelerazione,
  });
  return { sis, esito };
}

export function modiPerChiave(v: Valutazione): Map<string, Modo> {
  return new Map(v.sis.chiavi.map((c, k) => [c, v.esito.modi[k]!]));
}

/** Power of the dissipative forces (≤ 0) and of the applied ones, W. */
function potenze(v: Valutazione, vel: readonly number[]): { dissipativa: number; applicata: number } {
  const { sis, esito } = v;
  const prod = (r: readonly number[]) => r.reduce((s, x, i) => s + x * vel[i]!, 0);
  let dissipativa = 0;
  sis.vincoli.forEach((c, k) => {
    const m = esito.modi[k]!;
    if (c.attrito && (m === 2 || m === 3)) dissipativa += esito.attrito[k]! * prod(c.attrito.jt);
  });
  let applicata = 0;
  for (const f of sis.forzeAttive) {
    if (f.tipo !== 'resistenza' && f.tipo !== 'applicata') continue;
    const m = sis.perId.get(f.corpo);
    if (!m || m.dof < 0) continue;
    const p = f.vettore.x * vel[m.dof]! + f.vettore.y * vel[m.dof + 1]!;
    if (f.tipo === 'resistenza') dissipativa += p;
    else applicata += p;
  }
  return { dissipativa, applicata };
}

interface Integrato {
  readonly stato: StatoSimulazione;
  /** The end state evaluated: the start of the next step. */
  readonly fine: Valutazione;
}

/**
 * One Verlet step from `s` (evaluated in `inizio`) to the time `tFine`, with no event handling.
 * If the set of constraints at the end differs from the start, an event lies inside the step: up
 * to it the start set holds, so the acceleration is kept constant (exact for constant forces,
 * and the bisection shrinks such a step to the event).
 */
function integra(s: StatoSimulazione, tFine: number, inizio: Valutazione): Integrato {
  const h = tFine - s.t;
  const { q, v } = vettori(inizio.sis);
  const a0 = inizio.esito.accelerazione;
  const q1 = q.map((x, i) => x + v[i]! * h + 0.5 * a0[i]! * h * h);
  const vp = v.map((x, i) => x + a0[i]! * h);
  const noti = modiPerChiave(inizio);
  let previsto = conVettori(s, inizio.sis, q1, vp, tFine);
  // forces switch only at step boundaries: inside the step they are as at its start
  let meta = valuta(previsto, s.t);
  if (cambiato(inizio, meta)) {
    // on a curved path the prediction is off by ~h³ (a taut rope a hair short, its ends a hair
    // apart), which is not an event: put back on the constraints active at the start, a real
    // event still shows in the solver's modes
    previsto = proietta(previsto, noti);
    meta = valuta(previsto, s.t);
  }
  // a constraint that was not there at the start (a contact just reached, touching) does not act
  // inside the step: its impact comes after it
  const stessiVincoli =
    !cambiato(inizio, meta) && meta.sis.chiavi.every((c, k) => noti.has(c) || meta.esito.modi[k] === 0);
  const a1 = stessiVincoli ? meta.esito.accelerazione : a0;
  const v1 = v.map((x, i) => x + 0.5 * (a0[i]! + a1[i]!) * h);
  const grezzo = conVettori(previsto, meta.sis, q1, v1);
  // modes of the constraints that existed at the start of the step
  // (a contact that was not there is an impact to resolve, never something to project away)
  const modi = stessiVincoli
    ? new Map([...modiPerChiave(meta)].filter(([chiave]) => noti.has(chiave)))
    : noti;
  const proiettato = proietta(grezzo, modi);
  const fine = valuta(proiettato);
  const p0 = potenze(inizio, v);
  // the forces acting during the step (a step force switching off at its end still counts)
  const p1 = potenze(stessiVincoli ? meta : inizio, vettori(fine.sis).v);
  const stato: StatoSimulazione = {
    ...proiettato,
    dissipata: s.dissipata - 0.5 * (p0.dissipativa + p1.dissipativa) * h,
    lavoro: s.lavoro + 0.5 * (p0.applicata + p1.applicata) * h,
  };
  return { stato, fine };
}

/**
 * Whether the set of constraints changed between two evaluations: a contact or a rope that was
 * not there now overlaps (or is stretched), an active one disappeared, or a mode changed.
 */
export function cambiato(inizio: Valutazione, fine: Valutazione): boolean {
  const prima = modiPerChiave(inizio);
  const dopo = new Set<string>();
  for (let k = 0; k < fine.sis.chiavi.length; k++) {
    const chiave = fine.sis.chiavi[k]!;
    dopo.add(chiave);
    const m = prima.get(chiave);
    if (m === undefined) {
      if (fine.sis.scarti[k]! < 0) return true;
    } else if (m !== fine.esito.modi[k]) return true;
  }
  for (const [chiave, m] of prima) if (m !== 0 && !dopo.has(chiave)) return true;
  return false;
}

/** Longest sub-step for which no body moves more than a quarter of its size. */
function passoMassimo(v: Valutazione): number {
  const { sis, esito } = v;
  let limite = Infinity;
  for (const m of sis.mobili) {
    if (m.dof < 0) continue;
    const s = m.sagoma;
    let dimensione: number;
    if (s.tipo === 'cerchio') dimensione = 2 * s.raggio;
    else {
      const xs = s.punti.map((p) => p.x);
      const ys = s.punti.map((p) => p.y);
      dimensione = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    }
    if (!(dimensione > 0)) continue;
    const vel = Math.hypot(m.velocita.x, m.velocita.y);
    const acc = Math.hypot(esito.accelerazione[m.dof]!, esito.accelerazione[m.dof + 1]!);
    const d = FRAZIONE_SPOSTAMENTO * dimensione;
    // vel·h + ½acc·h² = d
    const h = acc > 0 ? (-vel + Math.sqrt(vel * vel + 2 * acc * d)) / acc : vel > 0 ? d / vel : Infinity;
    limite = Math.min(limite, h);
  }
  return limite;
}

/** Instants in (t, fine] at which a step force switches on or off. */
function prossimoCambioForze(s: StatoSimulazione, fine: number): number {
  let prossimo = fine;
  for (const o of s.scena.oggetti) {
    if (o.tipo !== 'forza' || !o.intervallo) continue;
    for (const t of [o.intervallo.da, o.intervallo.a]) {
      if (t !== null && t > s.t && t < prossimo) prossimo = t;
    }
  }
  return prossimo;
}

export interface Avanzamento {
  readonly stato: StatoSimulazione;
  readonly fine: Valutazione;
  readonly urti: readonly Urto[];
}

/** Resolves the impacts of `s`, if any, and evaluates the result. */
function dopoUrti(
  s: StatoSimulazione,
  v: Valutazione,
  urti: Urto[],
): { s: StatoSimulazione; v: Valutazione } {
  if (!ciSonoUrti(v.sis)) return { s, v };
  const r = risolviUrti(s);
  urti.push(...r.urti);
  return { s: r.stato, v: valuta(r.stato) };
}

/**
 * Advances the state to the time `tFine`, splitting at events, force switches and sub-steps.
 * `inizio` is the evaluation of `s` if already known (the `fine` of the previous call).
 */
export function avanzaFino(s: StatoSimulazione, tFine: number, inizio?: Valutazione): Avanzamento {
  const urti: Urto[] = [];
  let { s: cur, v: ini } = dopoUrti(s, inizio ?? valuta(s), urti);
  let eventi = 0;
  while (cur.t < tFine) {
    const limite = Math.min(prossimoCambioForze(cur, tFine), cur.t + passoMassimo(ini));
    const r = integra(cur, limite, ini);
    if (eventi >= MAX_EVENTI || !cambiato(ini, r.fine)) {
      // a sub-step can also end exactly touching, approaching: that is an impact too
      ({ s: cur, v: ini } = dopoUrti(r.stato, r.fine, urti));
      continue;
    }
    // an impact is located on the geometry first: the sub-step ends at the touch, where nothing
    // has changed yet and the impact is resolved (a few guesses, as the projection may differ)
    let basso = cur.t;
    let alto = limite;
    let primo = r;
    let arrivo: Integrato | null = null;
    for (let stima = 0; stima < MAX_STIME && !arrivo; stima++) {
      const t = istanteContatto(cur, ini, primo.fine, alto);
      if (t === null || !(t > basso && t < alto)) break;
      const prova = integra(cur, t, ini);
      if (cambiato(ini, prova.fine)) {
        alto = t;
        primo = prova;
      } else arrivo = prova;
    }
    if (arrivo) {
      eventi++;
      ({ s: cur, v: ini } = dopoUrti(arrivo.stato, arrivo.fine, urti));
      continue;
    }
    // otherwise bisection: the first end time at which the set of constraints changes
    while (alto - basso > PRECISIONE_EVENTO * DT_LABORATORIO) {
      const medio = 0.5 * (basso + alto);
      const prova = integra(cur, medio, ini);
      if (cambiato(ini, prova.fine)) {
        alto = medio;
        primo = prova;
      } else basso = medio;
    }
    eventi++;
    ({ s: cur, v: ini } = dopoUrti(primo.stato, primo.fine, urti));
  }
  return { stato: cur, fine: ini, urti };
}

/** n steps of dt: the time is always a whole number of steps, so frame rates do not matter. */
export function avanza(
  s: StatoSimulazione,
  passi: number,
  dt = DT_LABORATORIO,
  inizio?: Valutazione,
): Avanzamento {
  let r: Avanzamento = { stato: s, fine: inizio ?? valuta(s), urti: [] };
  const urti: Urto[] = [];
  const passo0 = Math.round(s.t / dt);
  for (let i = 1; i <= passi; i++) {
    r = avanzaFino(r.stato, (passo0 + i) * dt, r.fine);
    urti.push(...r.urti);
  }
  return { ...r, urti };
}

/** Velocity of a body or wedge in a state (for panels and tests). */
export function velocitaDi(v: Valutazione, id: string): Vec2 | null {
  const m = v.sis.perId.get(id);
  return m ? m.velocita : null;
}
