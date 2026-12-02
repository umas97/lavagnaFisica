// What the engine computes from a scene in an instant (SPEC §5.2). Renderer and panels read only
// this: they never compute physics. Every force carries its exactness (SPEC §2.1).
import type { Esattezza } from './esattezza';
import type { Vec2 } from './modello/vettore';

export const TIPI_FORZA = [
  'peso',
  'normale',
  'tensione',
  'attrito_statico',
  'attrito_dinamico',
  'elastica',
  'applicata',
  'reazione',
  'resistenza',
] as const;
export type TipoForza = (typeof TIPI_FORZA)[number];

export interface ForzaCalcolata {
  readonly tipo: TipoForza;
  /** Body the force acts on. */
  readonly corpo: string;
  /** What exerts it: a surface, a body, a rope, a spring, an applied force, or null (the Earth). */
  readonly origine: string | null;
  /** Point of application, world (the centre of mass until Phase 4). */
  readonly punto: Vec2;
  readonly vettore: Vec2;
  readonly esattezza: Esattezza;
}

export interface StatoCorpoCalcolato {
  readonly accelerazione: Vec2;
  readonly esattezza: Esattezza;
  /** Fixed bodies have no degrees of freedom: their acceleration is zero by definition. */
  readonly fisso: boolean;
}

export type TipoAvviso =
  /** Constraint forces not unique (SPEC §7.3). */
  | 'iperstatico'
  /** A rope that would have to push: T = 0 (SPEC §6.3). */
  | 'fune_allentata'
  /** A rope shorter than the distance between its ends (SPEC §15). */
  | 'fune_troppo_corta'
  /** No consistent set of contacts and frictions was found (SPEC §2.1). */
  | 'non_risolto'
  /** A rope's geometry is impossible (pulleys overlapping, ends inside a pulley). */
  | 'geometria_impossibile'
  /** Two shapes overlap: the contact is used, but the scene is not as drawn. */
  | 'compenetrazione';

export interface Avviso {
  readonly tipo: TipoAvviso;
  /** Objects involved, to highlight them. */
  readonly oggetti: readonly string[];
}

export interface Soluzione {
  readonly corpi: ReadonlyMap<string, StatoCorpoCalcolato>;
  readonly forze: readonly ForzaCalcolata[];
  readonly avvisi: readonly Avviso[];
  /** Relative residual of the dynamics, ‖M q̈ − F − Jᵀλ‖ / force scale (SPEC §7.2). */
  readonly residuo: number;
  /** False when the solver could not produce a trustworthy result: everything is `non_valida`. */
  readonly valida: boolean;
}
