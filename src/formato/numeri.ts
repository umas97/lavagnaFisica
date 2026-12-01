// Italian number formatting (SPEC §8.3): decimal comma, narrow space as thousands separator,
// significant digits with trailing zeros kept (2,00 · 3,20 · 10,0: decision 11 in STATO.md),
// scientific notation as "1,50·10¹¹", minus sign "−".

/** Narrow no-break space (U+202F): thin, and never splits a number across lines. */
export const SEPARATORE_MIGLIAIA = '\u202f';
export const MENO = '−';

const APICI: Readonly<Record<string, string>> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

export const CIFRE_MIN = 2;
export const CIFRE_MAX = 6;
export const CIFRE_DEFAULT = 3;

/** Clamps the significant digits setting to the allowed range (2–6, SPEC §8.3). */
export function cifreValide(cifre: number): number {
  return Math.min(CIFRE_MAX, Math.max(CIFRE_MIN, Math.round(cifre)));
}

/**
 * Rounds to `cifre` significant digits. Binary noise is absorbed first (15 digits): 9,81 · sin 30°
 * is 4,9049999… in doubles but 4,905 on paper, and must show as 4,91 like on the student's paper.
 */
export function arrotonda(valore: number, cifre: number): number {
  if (valore === 0 || !Number.isFinite(valore)) return valore;
  return Number(Number(valore.toPrecision(15)).toPrecision(cifre));
}

/** Decimal exponent of |valore| (floor of log10), exact on powers of ten. */
export function esponente(valore: number): number {
  if (valore === 0) return 0;
  // toExponential avoids the floating point errors of Math.log10 (log10(1000) = 2.9999…)
  const [, exp] = Math.abs(valore).toExponential().split('e');
  return Number(exp);
}

function raggruppaMigliaia(intera: string): string {
  if (intera.length <= 4) return intera; // Italian usage: 1500, but 15 000
  return intera.replace(/\B(?=(\d{3})+(?!\d))/g, SEPARATORE_MIGLIAIA);
}

/**
 * Fixed notation with exactly `cifre` significant digits: 2 → "2,00", 1234.5 → "1235" (cifre 4),
 * 1230 (cifre 3) → "1230". Integers never get a decimal part beyond the significant digits.
 */
export function formattaFisso(valore: number, cifre: number): string {
  const segno = valore < 0 ? MENO : '';
  const assoluto = Math.abs(arrotonda(valore, cifre));
  const decimali = Math.max(0, cifre - 1 - esponente(assoluto));
  const [intera = '0', frazione] = assoluto.toFixed(decimali).split('.');
  return segno + raggruppaMigliaia(intera) + (frazione ? `,${frazione}` : '');
}

/** "1,50·10¹¹" with `cifre` significant digits in the mantissa. */
export function formattaScientifico(valore: number, cifre: number): string {
  const [mantissa = '0', exp = '0'] = Number(valore.toPrecision(15))
    .toExponential(cifre - 1)
    .split('e');
  const segno = mantissa.startsWith('-') ? MENO : '';
  const apice = String(Number(exp))
    .split('')
    .map((c) => APICI[c] ?? c)
    .join('');
  return `${segno}${mantissa.replace('-', '').replace('.', ',')}·10${apice}`;
}
