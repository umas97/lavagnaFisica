// The state of a simulation (SPEC §7.4): the scene as it is at time t (bodies moved, with their
// velocities), plus what a scene cannot hold: the velocity of the movable wedges and the energy
// that left the mechanical system. The scene as built stays untouched: «Ricomincia» goes back to it.
import type { Scena } from '../modello/scena';
import type { Vec2 } from '../modello/vettore';
import type { Istante, Sistema } from '../sistema/assembla';

export interface StatoSimulazione {
  /** Simulated time, s. */
  readonly t: number;
  /** Bodies and wedges where they are now; every other object as built. */
  readonly scena: Scena;
  readonly velocitaCunei: ReadonlyMap<string, Vec2>;
  /** Energy dissipated so far by friction, drag, inelastic impacts and ropes snapping taut, J. */
  readonly dissipata: number;
  /** Work done so far by the applied forces, J. */
  readonly lavoro: number;
}

export function statoIniziale(scena: Scena): StatoSimulazione {
  return { t: 0, scena, velocitaCunei: new Map(), dissipata: 0, lavoro: 0 };
}

/** The instant as the assembly needs it; forces switch by `tForze` (the middle of a step). */
export function istante(s: StatoSimulazione, tForze = s.t): Istante {
  return { t: tForze, velocitaCunei: s.velocitaCunei, simulazione: true };
}

/** Positions (centres of mass) and velocities of the degrees of freedom of `sis`. */
export function vettori(sis: Sistema): { q: number[]; v: number[] } {
  const q = new Array<number>(sis.n).fill(0);
  const v = new Array<number>(sis.n).fill(0);
  for (const m of sis.mobili) {
    if (m.dof < 0) continue;
    q[m.dof] = m.posizione.x;
    q[m.dof + 1] = m.posizione.y;
    v[m.dof] = m.velocita.x;
    v[m.dof + 1] = m.velocita.y;
  }
  return { q, v };
}

/**
 * The state with the degrees of freedom of `sis` set to q and v. Bodies get the new position and
 * velocity; a wedge is translated so that its centroid goes to q.
 */
export function conVettori(
  s: StatoSimulazione,
  sis: Sistema,
  q: readonly number[],
  v: readonly number[],
  t = s.t,
): StatoSimulazione {
  const nuovi = new Map<string, { p: Vec2; v: Vec2; da: Vec2 }>();
  for (const m of sis.mobili) {
    if (m.dof < 0) continue;
    nuovi.set(m.id, {
      p: { x: q[m.dof]!, y: q[m.dof + 1]! },
      v: { x: v[m.dof]!, y: v[m.dof + 1]! },
      da: m.posizione,
    });
  }
  const velocitaCunei = new Map(s.velocitaCunei);
  const oggetti = s.scena.oggetti.map((o) => {
    const n = nuovi.get(o.id);
    if (!n) return o;
    if (o.tipo === 'piano_inclinato') {
      velocitaCunei.set(o.id, n.v);
      return {
        ...o,
        posizione: { x: o.posizione.x + (n.p.x - n.da.x), y: o.posizione.y + (n.p.y - n.da.y) },
      };
    }
    if ('velocita' in o) return { ...o, posizione: n.p, velocita: n.v };
    return o;
  });
  return { ...s, t, scena: { ...s.scena, oggetti }, velocitaCunei };
}

/** Kinetic energy of the degrees of freedom, J. */
export function cinetica(sis: Sistema, v: readonly number[]): number {
  let k = 0;
  for (let i = 0; i < sis.n; i++) {
    const w = sis.massaInversa[i]!;
    if (w > 0) k += (0.5 * v[i]! * v[i]!) / w;
  }
  return k;
}
