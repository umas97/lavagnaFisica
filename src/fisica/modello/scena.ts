// The scene: the serialisable document of what is on the board (SPEC §5.2, §6). It is the only
// thing that is saved, shared and undone.
import type { Annotazione } from './annotazioni';
import type { Collegamento } from './collegamenti';
import type { Corpo } from './corpi';
import type { Materiale, Superficie } from './superfici';

export type Oggetto = Corpo | Superficie | Collegamento | Annotazione;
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
  /**
   * Direction of x′ along an inclined plane in the free-body diagram (STATO.md decision 40):
   * down the slope (the default) or up. A teaching convention chosen per exercise.
   */
  assiPiano: 'giu' | 'su';
}

/**
 * Friction set by hand for a pair of objects (SPEC §6.2): body–surface, or body–body. Without it a
 * body–surface pair uses the surface's material, a body–body pair is smooth (STATO.md).
 */
export interface CoppiaAttrito {
  a: string;
  b: string;
  materiale: Materiale;
}

export interface Scena {
  /** Objects in drawing order (the last one is on top). */
  oggetti: Oggetto[];
  parametri: ParametriScena;
  coppie?: CoppiaAttrito[];
  /** Counter for short, stable ids ("o1", "o2", …): short ids keep links small. */
  prossimoId: number;
}

export function scenaVuota(): Scena {
  return {
    oggetti: [],
    parametri: { scala: 'laboratorio', g: 9.81, quotaZeroPotenziale: 0, assiPiano: 'giu' },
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

export function isCollegamento(o: Oggetto): o is Collegamento {
  return (
    o.tipo === 'molla' ||
    o.tipo === 'asta_rigida' ||
    o.tipo === 'carrucola' ||
    o.tipo === 'fune' ||
    o.tipo === 'forza'
  );
}

/** Ids of the objects that `o` refers to (links and forces hang on bodies and pulleys). */
export function riferimenti(o: Oggetto): string[] {
  switch (o.tipo) {
    case 'molla':
    case 'asta_rigida':
      return [o.a.corpo, o.b.corpo].filter((x): x is string => x !== null);
    case 'carrucola':
      return o.centro.corpo === null ? [] : [o.centro.corpo];
    case 'fune':
      return [o.a.corpo, o.b.corpo, ...o.percorso.map((p) => p.carrucola)].filter(
        (x): x is string => x !== null,
      );
    case 'forza':
      return [o.corpo];
    default:
      return [];
  }
}
