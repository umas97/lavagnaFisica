// Surfaces (SPEC §6.2). Each has a material with static and kinetic friction coefficients.
import type { Vec2 } from './vettore';

export interface Materiale {
  muStatico: number;
  muDinamico: number;
  /** "Smooth": friction is zero whatever the coefficients say. */
  liscia: boolean;
}

interface SuperficieBase {
  id: string;
  nome: string;
  materiale: Materiale;
}

/** Horizontal, infinite ground at height `quota`. */
export interface Suolo extends SuperficieBase {
  tipo: 'suolo';
  quota: number;
}

/**
 * Inclined plane drawn as a filled right triangle. `posizione` is the vertex at the foot of the
 * slope; `lunghezza` is the length of the sloping side; with verso 'destra' it rises to the right.
 */
export interface PianoInclinato extends SuperficieBase {
  tipo: 'piano_inclinato';
  posizione: Vec2;
  angolo: number;
  lunghezza: number;
  verso: 'destra' | 'sinistra';
  /** A movable wedge that slides on the ground (SPEC §6.2), or null for a fixed plane. */
  cuneo: Cuneo | null;
}

/** What only a movable wedge has: a mass, and a letter like a body's for the subscripts (N_AB). */
export interface Cuneo {
  massa: number;
  lettera: string;
}

/** Vertical wall standing on `posizione`, with the free side facing `lato`. */
export interface Parete extends SuperficieBase {
  tipo: 'parete';
  posizione: Vec2;
  altezza: number;
  lato: 'destra' | 'sinistra';
}

/** Free surface segment; bodies rest on the left side going from `a` to `b` (its normal). */
export interface Segmento extends SuperficieBase {
  tipo: 'segmento';
  a: Vec2;
  b: Vec2;
}

/** Circular guide (loop-the-loop, hemisphere): arc from `inizio` to `fine`, counter-clockwise. */
export interface GuidaCircolare extends SuperficieBase {
  tipo: 'guida_circolare';
  centro: Vec2;
  raggio: number;
  inizio: number;
  fine: number;
  /** Whether bodies run inside (loop) or outside (hemisphere) the circle. */
  interna: boolean;
}

export type Superficie = Suolo | PianoInclinato | Parete | Segmento | GuidaCircolare;
export type TipoSuperficie = Superficie['tipo'];
