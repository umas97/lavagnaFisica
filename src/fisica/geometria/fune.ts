// Path of an ideal rope over ideal pulleys (SPEC §6.3): straight free segments tangent to the
// pulleys, and arcs where it wraps them. Every node of the path (an end or a pulley) is a circle,
// the ends having radius 0, so a single formula gives every tangent.
//
// For a free segment with unit direction w from node i to node j, the derivative of the total
// length with respect to the position of node j is +w and with respect to node i is −w: moving a
// pulley's centre is like moving the external points the other way, and the arc absorbs the move
// of the tangent point. This is what the solver uses for the rope's Jacobian.
import type { Aggancio, Fune } from '../modello/collegamenti';
import type { Vec2 } from '../modello/vettore';
import { puntoAggancio, type Indice } from './agganci';

export interface Nodo {
  /** Centre (for an end, the end itself). */
  readonly centro: Vec2;
  readonly raggio: number;
  /** +1 if the rope turns counter-clockwise around it, −1 clockwise (0 for an end). */
  readonly senso: number;
  /** What the node is attached to: a body point or the world. */
  readonly aggancio: Aggancio;
}

export interface Tratto {
  readonly da: Vec2;
  readonly a: Vec2;
  /** Unit direction from `da` to `a`. */
  readonly u: Vec2;
  readonly lunghezza: number;
  /** Indices of the nodes it joins. */
  readonly i: number;
  readonly j: number;
}

export interface Arco {
  readonly centro: Vec2;
  readonly raggio: number;
  /** Angles of the tangent points (in, out), radians. */
  readonly inizio: number;
  readonly fine: number;
  readonly senso: number;
  /** Wrapped angle, in [0, 2π). */
  readonly angolo: number;
}

export interface PercorsoFune {
  readonly nodi: readonly Nodo[];
  readonly tratti: readonly Tratto[];
  readonly archi: readonly Arco[];
  /** Current geometric length of the path, m. */
  readonly lunghezza: number;
}

/**
 * Common tangent from circle 1 to circle 2 (radius 0 = a point), with each centre on the left
 * of the travel direction when its `senso` is +1 and on the right when −1. Null when the circles
 * overlap so that no such tangent exists.
 */
export function tangente(
  c1: Vec2,
  r1: number,
  s1: number,
  c2: Vec2,
  r2: number,
  s2: number,
): { da: Vec2; a: Vec2; u: Vec2; lunghezza: number } | null {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  // left normal n of the line: (Ci − P)·n = si·ri for both centres
  const k = s2 * r2 - s1 * r1;
  if (d === 0 || Math.abs(k) > d) return null;
  const beta = Math.acos(k / d);
  const fi = Math.atan2(dy, dx) + beta;
  const n = { x: Math.cos(fi), y: Math.sin(fi) };
  const u = { x: n.y, y: -n.x };
  const da = { x: c1.x - s1 * r1 * n.x, y: c1.y - s1 * r1 * n.y };
  const a = { x: c2.x - s2 * r2 * n.x, y: c2.y - s2 * r2 * n.y };
  return { da, a, u, lunghezza: (a.x - da.x) * u.x + (a.y - da.y) * u.y };
}

function angoloAvvolto(da: number, a: number, senso: number): number {
  const giro = 2 * Math.PI;
  const delta = senso > 0 ? a - da : da - a;
  return ((delta % giro) + giro) % giro;
}

/** The rope's path, or null if an attachment or a pulley is missing or the geometry is impossible. */
export function percorsoFune(f: Fune, ix: Indice): PercorsoFune | null {
  const nodi: Nodo[] = [];
  const estremo = (a: Aggancio) => {
    const p = puntoAggancio(ix, a);
    return p && { centro: p, raggio: 0, senso: 0, aggancio: a };
  };
  const primo = estremo(f.a);
  if (!primo) return null;
  nodi.push(primo);
  for (const p of f.percorso) {
    const c = ix.carrucole.get(p.carrucola);
    const centro = c && puntoAggancio(ix, c.centro);
    if (!c || !centro) return null;
    nodi.push({ centro, raggio: c.raggio, senso: p.antiorario ? 1 : -1, aggancio: c.centro });
  }
  const ultimo = estremo(f.b);
  if (!ultimo) return null;
  nodi.push(ultimo);

  const tratti: Tratto[] = [];
  for (let i = 0; i + 1 < nodi.length; i++) {
    const n1 = nodi[i]!;
    const n2 = nodi[i + 1]!;
    const t = tangente(n1.centro, n1.raggio, n1.senso, n2.centro, n2.raggio, n2.senso);
    if (!t) return null;
    tratti.push({ ...t, i, j: i + 1 });
  }

  const archi: Arco[] = [];
  let lunghezza = tratti.reduce((s, t) => s + t.lunghezza, 0);
  for (let k = 1; k + 1 < nodi.length; k++) {
    const n = nodi[k]!;
    const entra = tratti[k - 1]!.a;
    const esce = tratti[k]!.da;
    const inizio = Math.atan2(entra.y - n.centro.y, entra.x - n.centro.x);
    const fine = Math.atan2(esce.y - n.centro.y, esce.x - n.centro.x);
    const angolo = angoloAvvolto(inizio, fine, n.senso);
    archi.push({ centro: n.centro, raggio: n.raggio, inizio, fine, senso: n.senso, angolo });
    lunghezza += n.raggio * angolo;
  }
  return { nodi, tratti, archi, lunghezza };
}
