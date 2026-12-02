// Links and constraints between bodies (SPEC §6.3) and applied forces (SPEC §6.4).
import type { Vec2 } from './vettore';

/**
 * Where a link is attached: to a body (point in the body frame, relative to its centre of mass),
 * to a surface (point in the surface's frame, see `riferimento` in geometria/agganci.ts, so that it
 * follows the surface) or to the world (`corpo` null, point in world coordinates). The field keeps
 * its name `corpo` for the file format: it is the id of the object the link hangs on.
 */
export interface Aggancio {
  corpo: string | null;
  punto: Vec2;
}

/** Ideal spring: Hooke's law, massless, works in compression too. */
export interface Molla {
  tipo: 'molla';
  id: string;
  nome: string;
  /** Elastic constant, N/m. */
  k: number;
  /** Rest length, m. */
  lunghezzaRiposo: number;
  a: Aggancio;
  b: Aggancio;
}

/** Massless rigid rod: the distance between its ends stays `lunghezza` (bilateral). */
export interface AstaRigida {
  tipo: 'asta_rigida';
  id: string;
  nome: string;
  lunghezza: number;
  a: Aggancio;
  b: Aggancio;
}

/** Ideal pulley: fixed in the world or carried by a body (mobile pulley). */
export interface Carrucola {
  tipo: 'carrucola';
  id: string;
  nome: string;
  /** Centre: in the world when `corpo` is null, else in the body frame. */
  centro: Aggancio;
  raggio: number;
}

/** A pulley on the path of a rope, and the way the rope goes round it. */
export interface Passaggio {
  carrucola: string;
  /** Going from `a` to `b`, the rope turns counter-clockwise around this pulley. */
  antiorario: boolean;
}

/**
 * Ideal rope (SPEC §6.3): inextensible, massless, unilateral. From `a` through the pulleys of
 * `percorso`, in order, to `b`; its total length is `lunghezza`.
 */
export interface Fune {
  tipo: 'fune';
  id: string;
  nome: string;
  a: Aggancio;
  b: Aggancio;
  percorso: Passaggio[];
  lunghezza: number;
}

/**
 * Applied force on a body (SPEC §6.4): constant modulus and direction, acting always or only in a
 * time window (a step force, STATO.md decision 51).
 */
export interface ForzaApplicata {
  tipo: 'forza';
  id: string;
  nome: string;
  corpo: string;
  /** Modulus, N (≥ 0). */
  modulo: number;
  /** Direction, radians counter-clockwise from +x. */
  angolo: number;
  /** Acts from `da` to `a` seconds of simulated time (`a` null: until the end); absent: always. */
  intervallo?: { da: number; a: number | null };
}

/** Whether an applied force acts at time t (statics, outside a simulation, is t = 0). */
export function forzaAttiva(f: ForzaApplicata, t: number): boolean {
  if (!f.intervallo) return true;
  return t >= f.intervallo.da && (f.intervallo.a === null || t < f.intervallo.a);
}

export type Collegamento = Molla | AstaRigida | Carrucola | Fune | ForzaApplicata;
export type TipoCollegamento = Collegamento['tipo'];
