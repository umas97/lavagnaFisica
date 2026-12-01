// The scene: the serialisable document of what is on the board (SPEC §5.2, §6). It is the only
// thing that is saved, shared and undone.
import type { Annotazione } from './annotazioni';
import type { Corpo } from './corpi';
import type { Superficie } from './superfici';

export type Oggetto = Corpo | Superficie | Annotazione;
export type TipoOggetto = Oggetto['tipo'];

export const SCALE = ['laboratorio', 'terra_luna', 'sistema_solare'] as const;
export type ScalaScena = (typeof SCALE)[number];

export interface ParametriScena {
  /** Typical scale: decides grid, units, dt and starting playback speed (SPEC §6.7). */
  scala: ScalaScena;
  /** Uniform gravity, m/s² (0 = absent). */
  g: number;
  /** Height of the zero of gravitational potential energy, m. */
  quotaZeroPotenziale: number;
}

export interface Scena {
  /** Objects in drawing order (the last one is on top). */
  oggetti: Oggetto[];
  parametri: ParametriScena;
  /** Counter for short, stable ids ("o1", "o2", …): short ids keep links small. */
  prossimoId: number;
}

export function scenaVuota(): Scena {
  return {
    oggetti: [],
    parametri: { scala: 'laboratorio', g: 9.81, quotaZeroPotenziale: 0 },
    prossimoId: 1,
  };
}

export function isCorpo(o: Oggetto): o is Corpo {
  return (
    o.tipo === 'punto' ||
    o.tipo === 'blocco' ||
    o.tipo === 'disco' ||
    o.tipo === 'asta' ||
    o.tipo === 'poligono'
  );
}

export function isSuperficie(o: Oggetto): o is Superficie {
  return (
    o.tipo === 'suolo' ||
    o.tipo === 'piano_inclinato' ||
    o.tipo === 'parete' ||
    o.tipo === 'segmento' ||
    o.tipo === 'guida_circolare'
  );
}

export function isAnnotazione(o: Oggetto): o is Annotazione {
  return o.tipo === 'testo' || o.tipo === 'tratto' || o.tipo === 'freccia';
}
