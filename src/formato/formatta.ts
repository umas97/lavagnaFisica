// A physical value as shown on screen (SPEC §8.3, §2.1): "3,20 mN", "35,0 cm", "1,50·10¹¹ m".
// The unit is chosen automatically among the display units of the dimension; outside their range
// the value is written in scientific notation in the base unit. Values negligible with respect to
// the scale of the quantity are a clean 0, never "−0,000" or "3,4·10⁻¹⁷ N".
import { arrotonda, CIFRE_DEFAULT, cifreValide, formattaFisso, formattaScientifico } from './numeri';
import { DIMENSIONI, type Dimensione, type Unita } from './unita';

/** Below this fraction of the quantity's scale a value is shown as 0 (SPEC §2.1). */
export const SOGLIA_ZERO_RELATIVA = 1e-12;

/** Without a prefix, fixed notation is used between these bounds (SPEC §8.3). */
const MIN_FISSO = 1e-3;
const MAX_FISSO = 1e6;
/** Upper bound of the largest prefixed unit, in that unit (999 km, then 1,00·10⁶ m). */
const MAX_IN_UNITA = 1000;

export interface OpzioniFormato {
  /** Significant digits, 2–6 (default 3). */
  readonly cifre?: number;
  /**
   * Typical magnitude of this quantity in the scene (for example the largest force), in SI.
   * A value smaller than 1e-12 times the scale is shown as 0.
   */
  readonly scala?: number;
}

export interface ValoreFormattato {
  readonly numero: string;
  readonly unita: string;
  /** Number and unit together, joined by a no-break space when the unit wants one. */
  readonly testo: string;
}

function componi(numero: string, unita: Unita, spazio: boolean): ValoreFormattato {
  const sep = unita.simbolo === '' ? '' : spazio ? '\u00a0' : '';
  return { numero, unita: unita.simbolo, testo: numero + sep + unita.simbolo };
}

/** The display unit for |valore| (already rounded), or undefined for scientific notation. */
function scegliUnita(assoluto: number, unita: readonly Unita[], base: Unita): Unita | undefined {
  for (let i = unita.length - 1; i >= 0; i--) {
    const corrente = unita[i]!;
    const successiva = unita[i + 1];
    const isBase = corrente.fattore === base.fattore;
    const minimo = i === 0 && isBase ? MIN_FISSO * base.fattore : corrente.fattore;
    const massimo = successiva
      ? successiva.fattore
      : isBase
        ? MAX_FISSO * base.fattore
        : MAX_IN_UNITA * corrente.fattore;
    // A tiny tolerance absorbs binary noise on the boundaries (0.01 m is 1,00 cm)
    if (assoluto >= minimo * (1 - 1e-12) && assoluto < massimo * (1 - 1e-12)) return corrente;
  }
  return undefined;
}

/** Formats a value given in SI units (angles in radians) for display. */
export function formatta(
  valoreSI: number,
  dimensione: Dimensione,
  opzioni: OpzioniFormato = {},
): ValoreFormattato {
  const def = DIMENSIONI[dimensione];
  const cifre = cifreValide(opzioni.cifre ?? CIFRE_DEFAULT);

  if (Number.isNaN(valoreSI)) return componi('—', def.base, def.spazio);
  if (!Number.isFinite(valoreSI)) return componi(valoreSI > 0 ? '∞' : '−∞', def.base, def.spazio);

  const scala = Math.abs(opzioni.scala ?? 0);
  const trascurabile = valoreSI === 0 || Math.abs(valoreSI) < SOGLIA_ZERO_RELATIVA * scala;
  if (trascurabile) return componi('0', def.base, def.spazio);

  // The unit is chosen on the rounded value (999,6 m is 1,00 km), but the digits are computed from
  // the exact value: rounding twice through a non-decimal factor (°, min, h) would change them.
  const arrotondato = arrotonda(valoreSI, cifre);
  const unita = scegliUnita(Math.abs(arrotondato), def.visualizzate, def.base);
  if (unita) return componi(formattaFisso(valoreSI / unita.fattore, cifre), unita, def.spazio);
  return componi(formattaScientifico(valoreSI / def.base.fattore, cifre), def.base, def.spazio);
}
