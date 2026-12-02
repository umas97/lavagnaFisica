// The instantaneous problem (SPEC §7.2):  M q̈ = F + Wᵀλ,  J q̈ = −J̇q̇  on the active constraints,
// with complementarity for unilateral constraints (contacts, ropes) and Coulomb friction.
//
// Method: search of the active set. Each unilateral constraint is inactive or active; an active
// contact with friction sticks (tangential acceleration zero, |f| ≤ μs N) or slips (f = −μk N s).
// For a choice of modes the equalities are solved exactly (minimum-norm least squares, which
// also handles statically indeterminate systems, SPEC §7.3); then every inequality is checked.
// The worst violation flips its mode and the search goes on; a mode set seen twice falls back to
// trying every combination. The answer is accepted only if it satisfies every condition, so a
// wrong set of forces is never returned as right (SPEC §2.1).
import { minimiQuadrati, nucleo, trasposta, type Matrice } from './algebra';

export interface Attrito {
  /** Tangential row (relative tangential acceleration of the contact). */
  readonly jt: readonly number[];
  readonly ct: number;
  readonly muS: number;
  readonly muK: number;
  /** Already sliding with this sign of the tangential velocity (0 = at rest). */
  readonly scivolando: -1 | 0 | 1;
}

export interface Vincolo {
  readonly j: readonly number[];
  /** J̇q̇: the constraint's second derivative is J q̈ + c. */
  readonly c: number;
  readonly unilaterale: boolean;
  readonly attrito: Attrito | null;
}

export interface Problema {
  readonly massaInversa: readonly number[];
  readonly forze: readonly number[];
  readonly vincoli: readonly Vincolo[];
  /** Typical force and acceleration of the scene, for relative tolerances. */
  readonly scalaForza: number;
  readonly scalaAccelerazione: number;
}

/** 0 inactive, 1 active (sticking if it has friction), 2 slipping forwards, 3 backwards. */
export type Modo = 0 | 1 | 2 | 3;

export interface Esito {
  readonly ok: boolean;
  readonly modi: readonly Modo[];
  readonly accelerazione: number[];
  /** Normal (or rope, rod) force of each constraint, 0 if inactive. */
  readonly lambda: number[];
  /** Friction force along the tangent of each constraint. */
  readonly attrito: number[];
  /** Constraints whose force the equations cannot determine. */
  readonly indeterminati: ReadonlySet<number>;
  readonly residuo: number;
}

const TOLL = 1e-9;

interface Riga {
  readonly k: number;
  readonly tangente: boolean;
  readonly j: readonly number[];
  readonly w: number[];
  readonly c: number;
}

function righe(p: Problema, modi: readonly Modo[]): Riga[] {
  const out: Riga[] = [];
  p.vincoli.forEach((v, k) => {
    const m = modi[k]!;
    if (m === 0) return;
    const w = [...v.j];
    if (v.attrito && (m === 2 || m === 3)) {
      const s = m === 2 ? 1 : -1;
      for (let i = 0; i < w.length; i++) w[i]! -= v.attrito.muK * s * v.attrito.jt[i]!;
    }
    out.push({ k, tangente: false, j: v.j, w, c: v.c });
    if (v.attrito && m === 1)
      out.push({ k, tangente: true, j: v.attrito.jt, w: [...v.attrito.jt], c: v.attrito.ct });
  });
  return out;
}

interface Tentativo extends Esito {
  /** Index of the worst violated condition and the mode it asks for, or null. */
  readonly correzione: { k: number; modo: Modo; quanto: number } | null;
  /** Every violated condition and the mode it asks for. */
  readonly correzioni: readonly { k: number; modo: Modo; quanto: number }[];
}

function risolviModi(p: Problema, modi: readonly Modo[], conNucleo = false): Tentativo {
  const n = p.massaInversa.length;
  const r = righe(p, modi);
  const minvF = p.forze.map((f, i) => f * p.massaInversa[i]!);
  // A = J M⁻¹ Wᵀ,  b = −c − J M⁻¹ F
  const a: Matrice = r.map((ri) =>
    r.map((rj) => ri.j.reduce((s, x, i) => s + x * p.massaInversa[i]! * rj.w[i]!, 0)),
  );
  const b = r.map((ri) => -ri.c - ri.j.reduce((s, x, i) => s + x * minvF[i]!, 0));
  const ls = minimiQuadrati(a, b, r.length);
  const acc = p.forze.map((f, i) => {
    let g = f;
    r.forEach((ri, q) => (g += ri.w[i]! * ls.x[q]!));
    return g * p.massaInversa[i]!;
  });

  const lambda = new Array<number>(p.vincoli.length).fill(0);
  const attrito = new Array<number>(p.vincoli.length).fill(0);
  r.forEach((ri, q) => {
    if (ri.tangente) attrito[ri.k] = ls.x[q]!;
    else lambda[ri.k] = ls.x[q]!;
  });
  p.vincoli.forEach((v, k) => {
    const m = modi[k]!;
    if (v.attrito && (m === 2 || m === 3)) attrito[k] = -v.attrito.muK * (m === 2 ? 1 : -1) * lambda[k]!;
  });

  // residual of the dynamics and of the active constraints, relative
  let residuo = ls.residuo / Math.max(p.scalaAccelerazione, 1e-300);
  for (let i = 0; i < n; i++) {
    let g = p.forze[i]!;
    r.forEach((ri, q) => (g += ri.w[i]! * ls.x[q]!));
    residuo = Math.max(residuo, Math.abs(acc[i]! / p.massaInversa[i]! - g) / p.scalaForza);
  }

  // constraint forces the equations cannot fix: the null space of Wᵀ
  const indeterminati = new Set<number>();
  if (conNucleo && r.length > 0) {
    for (const z of nucleo(
      trasposta(
        r.map((ri) => ri.w),
        n,
      ),
      r.length,
    )) {
      z.forEach((zq, q) => {
        if (Math.abs(zq) > 1e-8) indeterminati.add(r[q]!.k);
      });
    }
  }

  const tf = TOLL * p.scalaForza;
  const ta = TOLL * p.scalaAccelerazione;
  let correzione: Tentativo['correzione'] = null;
  const correzioni: { k: number; modo: Modo; quanto: number }[] = [];
  const proponi = (k: number, modo: Modo, quanto: number) => {
    correzioni.push({ k, modo, quanto });
    if (!correzione || quanto > correzione.quanto) correzione = { k, modo, quanto };
  };
  const prodotto = (riga: readonly number[]) => riga.reduce((s, x, i) => s + x * acc[i]!, 0);
  p.vincoli.forEach((v, k) => {
    const m = modi[k]!;
    if (!v.unilaterale) return;
    if (m === 0) {
      const gpp = prodotto(v.j) + v.c;
      if (gpp < -ta)
        proponi(
          k,
          v.attrito ? (v.attrito.scivolando === 0 ? 1 : v.attrito.scivolando > 0 ? 2 : 3) : 1,
          -gpp / p.scalaAccelerazione,
        );
      return;
    }
    if (lambda[k]! < -tf) {
      proponi(k, 0, -lambda[k]! / p.scalaForza);
      return;
    }
    if (!v.attrito) return;
    if (m === 1) {
      const eccesso = Math.abs(attrito[k]!) - v.attrito.muS * lambda[k]!;
      // the body tends to move against the friction it would need
      if (eccesso > tf) proponi(k, attrito[k]! > 0 ? 3 : 2, eccesso / p.scalaForza);
    } else if (v.attrito.scivolando === 0) {
      const s = m === 2 ? 1 : -1;
      const at = s * (prodotto(v.attrito.jt) + v.attrito.ct);
      if (at < -ta) proponi(k, 1, -at / p.scalaAccelerazione);
    }
  });

  const consistente = residuo < 1e-9;
  return {
    ok: consistente && correzione === null,
    modi,
    accelerazione: acc,
    lambda,
    attrito,
    indeterminati,
    residuo,
    correzione,
    correzioni,
  };
}

/** Mode choices allowed for each constraint. */
function scelte(v: Vincolo): Modo[] {
  if (!v.unilaterale) return [1];
  if (!v.attrito) return [1, 0];
  if (v.attrito.scivolando !== 0) return [v.attrito.scivolando > 0 ? 2 : 3, 0];
  return [1, 2, 3, 0];
}

/** Every combination is tried only for small problems (4^7 ≈ 16 000 solves of a few unknowns). */
const MAX_COMBINAZIONI = 16384;

/**
 * Active-set search on one independent group of constraints. First every violated condition is
 * corrected at once (few rounds in the common case); if a set of modes comes back, one correction
 * at a time; then, for small groups, every combination.
 */
function risolviGruppo(p: Problema): Esito {
  let modi: Modo[] = p.vincoli.map((v) => scelte(v)[0]!);
  const visti = new Set<string>();
  let ultimo: Tentativo | null = null;
  let tutteInsieme = true;
  for (let giro = 0; giro < 6 * p.vincoli.length + 8; giro++) {
    const chiave = modi.join('');
    if (visti.has(chiave)) {
      if (!tutteInsieme || !ultimo?.correzione) break;
      tutteInsieme = false;
      const c = ultimo.correzione;
      modi = ultimo.modi.map((m, k) => (k === c.k ? c.modo : m));
      continue;
    }
    visti.add(chiave);
    ultimo = risolviModi(p, modi);
    if (ultimo.ok) return risolviModi(p, modi, true);
    if (!ultimo.correzione) break; // inconsistent equalities: no mode change can help here
    if (tutteInsieme) {
      const nuovi = [...modi];
      for (const c of ultimo.correzioni) nuovi[c.k] = c.modo;
      modi = nuovi;
    } else {
      const c = ultimo.correzione;
      modi = modi.map((m, k) => (k === c.k ? c.modo : m));
    }
  }

  // fallback: every combination of modes, in a fixed order
  const opzioni = p.vincoli.map(scelte);
  const totale = opzioni.reduce((t, o) => t * o.length, 1);
  if (totale <= MAX_COMBINAZIONI) {
    for (let indice = 0; indice < totale; indice++) {
      let resto = indice;
      const prova = opzioni.map((o) => {
        const m = o[resto % o.length]!;
        resto = Math.floor(resto / o.length);
        return m;
      });
      if (visti.has(prova.join(''))) continue;
      const t = risolviModi(p, prova);
      if (t.ok) return risolviModi(p, prova, true);
    }
  }
  const finale = ultimo ?? risolviModi(p, modi);
  return { ...finale, ok: false };
}

/**
 * Bodies not linked by any constraint do not influence each other: each group of degrees of
 * freedom joined by constraints is solved on its own. Same result, much smaller systems.
 */
export function risolviIstante(p: Problema): Esito {
  const n = p.massaInversa.length;
  // union-find on degrees of freedom; x and y of a body always go together
  const padre = Array.from({ length: n }, (_, i) => i);
  const radice = (i: number): number => {
    while (padre[i] !== i) {
      padre[i] = padre[padre[i]!]!;
      i = padre[i]!;
    }
    return i;
  };
  const unisci = (a: number, b: number) => {
    const ra = radice(a);
    const rb = radice(b);
    if (ra !== rb) padre[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  for (let i = 0; i + 1 < n; i += 2) unisci(i, i + 1);
  const dofDi = (v: Vincolo) => {
    const d: number[] = [];
    for (let i = 0; i < n; i++) if (v.j[i] !== 0 || (v.attrito && v.attrito.jt[i] !== 0)) d.push(i);
    return d;
  };
  const dofVincoli = p.vincoli.map(dofDi);
  for (const d of dofVincoli) for (let q = 1; q < d.length; q++) unisci(d[0]!, d[q]!);

  const gruppi = new Map<number, { dof: number[]; vincoli: number[] }>();
  for (let i = 0; i < n; i++) {
    const r = radice(i);
    if (!gruppi.has(r)) gruppi.set(r, { dof: [], vincoli: [] });
    gruppi.get(r)!.dof.push(i);
  }
  const orfani: number[] = [];
  dofVincoli.forEach((d, k) => {
    if (d.length === 0) orfani.push(k);
    else gruppi.get(radice(d[0]!))!.vincoli.push(k);
  });

  const accelerazione = new Array<number>(n).fill(0);
  const lambda = new Array<number>(p.vincoli.length).fill(0);
  const attrito = new Array<number>(p.vincoli.length).fill(0);
  const modi: Modo[] = p.vincoli.map(() => 0);
  const indeterminati = new Set<number>();
  let ok = true;
  let residuo = 0;
  for (const g of gruppi.values()) {
    // a free body: a = F/m, nothing to search
    if (g.vincoli.length === 0) {
      for (const i of g.dof) accelerazione[i] = p.massaInversa[i]! * p.forze[i]!;
      continue;
    }
    const sotto: Problema = {
      massaInversa: g.dof.map((i) => p.massaInversa[i]!),
      forze: g.dof.map((i) => p.forze[i]!),
      vincoli: g.vincoli.map((k) => {
        const v = p.vincoli[k]!;
        return {
          ...v,
          j: g.dof.map((i) => v.j[i]!),
          attrito: v.attrito ? { ...v.attrito, jt: g.dof.map((i) => v.attrito!.jt[i]!) } : null,
        };
      }),
      scalaForza: p.scalaForza,
      scalaAccelerazione: p.scalaAccelerazione,
    };
    const e = risolviGruppo(sotto);
    ok &&= e.ok;
    residuo = Math.max(residuo, e.residuo);
    g.dof.forEach((i, q) => (accelerazione[i] = e.accelerazione[q]!));
    g.vincoli.forEach((k, q) => {
      lambda[k] = e.lambda[q]!;
      attrito[k] = e.attrito[q]!;
      modi[k] = e.modi[q]!;
      if (e.indeterminati.has(q)) indeterminati.add(k);
    });
  }
  // a constraint touching no degree of freedom (between fixed things) carries no force here
  for (const k of orfani) modi[k] = 0;
  return { ok, modi, accelerazione, lambda, attrito, indeterminati, residuo };
}
