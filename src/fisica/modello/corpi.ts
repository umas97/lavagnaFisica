// Bodies (SPEC §6.1). Position is the centre of mass, angle in radians counter-clockwise.
import type { Vec2 } from './vettore';

export interface StatoCinematico {
  posizione: Vec2;
  angolo: number;
  velocita: Vec2;
  velocitaAngolare: number;
}

interface CorpoBase extends StatoCinematico {
  id: string;
  nome: string;
  massa: number;
  /** Electric charge in coulombs (0 = neutral). */
  carica: number;
  fisso: boolean;
  /** On by default until Phase 4: the body behaves as an extended point mass (SPEC §6.1). */
  rotazioneBloccata: boolean;
  /** Moment of inertia given by the exercise, or null to compute it from the geometry. */
  inerziaManuale: number | null;
}

export interface PuntoMateriale extends CorpoBase {
  tipo: 'punto';
  /** Drawing radius only: a point mass has no size. */
  raggioGrafico: number;
}

export interface Blocco extends CorpoBase {
  tipo: 'blocco';
  larghezza: number;
  altezza: number;
}

export const DISTRIBUZIONI = ['piena', 'anello', 'sfera_piena', 'sfera_cava'] as const;
export type Distribuzione = (typeof DISTRIBUZIONI)[number];

export interface Disco extends CorpoBase {
  tipo: 'disco';
  raggio: number;
  distribuzione: Distribuzione;
}

export interface Asta extends CorpoBase {
  tipo: 'asta';
  lunghezza: number;
}

export interface Poligono extends CorpoBase {
  tipo: 'poligono';
  /** Convex, counter-clockwise, relative to the centre of mass in the body frame. */
  vertici: Vec2[];
}

export type Corpo = PuntoMateriale | Blocco | Disco | Asta | Poligono;
export type TipoCorpo = Corpo['tipo'];
export const TIPI_CORPO = [
  'punto',
  'blocco',
  'disco',
  'asta',
  'poligono',
] as const satisfies readonly TipoCorpo[];
