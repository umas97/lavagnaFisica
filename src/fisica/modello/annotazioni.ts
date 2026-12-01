// Non-physical elements (SPEC §6.6): they are drawn, saved and undone like the rest, but they
// never enter the solver.
import type { Vec2 } from './vettore';

export interface Testo {
  tipo: 'testo';
  id: string;
  posizione: Vec2;
  /** Text with optional KaTeX between $…$. */
  testo: string;
  /** Font size in CSS pixels at zoom 1 of the screen (text does not scale with the board). */
  dimensione: number;
}

export interface Tratto {
  tipo: 'tratto';
  id: string;
  /** Points in world coordinates. */
  punti: Vec2[];
  /** Line width in CSS pixels. */
  spessore: number;
  colore: ColoreAnnotazione;
}

export interface Freccia {
  tipo: 'freccia';
  id: string;
  da: Vec2;
  a: Vec2;
  colore: ColoreAnnotazione;
}

/** Annotation colours are theme tokens, not free colours, so they work in both themes. */
export const COLORI_ANNOTAZIONE = ['testo', 'accento', 'blu', 'verde', 'rosso'] as const;
export type ColoreAnnotazione = (typeof COLORI_ANNOTAZIONE)[number];

export type Annotazione = Testo | Tratto | Freccia;
export type TipoAnnotazione = Annotazione['tipo'];
