// Reading typed values (SPEC §8.3): "200 g", "1,5 kN", "30°", "1,2e3 N", "3,0·10^8 m/s".
// The result is in SI (angles in radians). An incompatible unit ("5 N" in a mass field) is an
// error with a reason, never a wrong value accepted in silence.
import { dimensioneDi, DIMENSIONI, trovaUnita, type Dimensione } from './unita';

export type ErroreLettura = 'vuoto' | 'numero' | 'unita_sconosciuta' | 'unita_incompatibile';

export type Lettura =
  | { readonly ok: true; readonly valore: number }
  | {
      readonly ok: false;
      readonly errore: ErroreLettura;
      /** For 'unita_incompatibile': the dimension the typed unit belongs to. */
      readonly dimensioneTrovata?: Dimensione;
    };

const APICI: Readonly<Record<string, string>> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁻': '-',
  '⁺': '+',
};

// sign, number body, then an optional exponent (e3 / ·10^3 / ·10³ / x10^3), then the unit
const NUMERO = new RegExp(
  '^([+-]?)\\s*' +
    '(\\d[\\d.,]*|[.,]\\d+)' +
    '(?:\\s*[eE]\\s*([+-]?\\d+)|\\s*[·*x×]\\s*10\\s*(?:\\^\\s*\\(?([+-]?\\d+)\\)?|([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)))?' +
    '\\s*(.*)$',
  'u',
);

/** Interprets the digits with Italian or English separators; NaN if ambiguous or malformed. */
function leggiCorpo(corpo: string): number {
  const virgole = corpo.split(',').length - 1;
  const punti = corpo.split('.').length - 1;
  let normalizzato: string;
  if (virgole > 0 && punti > 0) {
    // Both: the last one is the decimal separator, the other groups thousands ("1.500,5" / "1,500.5")
    const decimale = corpo.lastIndexOf(',') > corpo.lastIndexOf('.') ? ',' : '.';
    const migliaia = decimale === ',' ? '.' : ',';
    const [intera = '', frazione = '', ...resto] = corpo.split(decimale);
    if (resto.length > 0 || frazione.includes(migliaia) || !gruppiValidi(intera, migliaia)) return NaN;
    normalizzato = `${intera.split(migliaia).join('')}.${frazione}`;
  } else if (punti > 1) {
    // "1.500.000": Italian thousands
    if (!gruppiValidi(corpo, '.')) return NaN;
    normalizzato = corpo.split('.').join('');
  } else if (virgole > 1) {
    return NaN;
  } else {
    // a single comma or dot is the decimal separator (students type both)
    normalizzato = corpo.replace(',', '.');
  }
  if (!/^\d*\.?\d*$/.test(normalizzato) || !/\d/.test(normalizzato)) return NaN;
  return Number(normalizzato);
}

function gruppiValidi(intera: string, separatore: string): boolean {
  const gruppi = intera.split(separatore);
  return gruppi.every((g, i) => (i === 0 ? /^\d{1,3}$/.test(g) : /^\d{3}$/.test(g)));
}

/**
 * Reads a typed value for a field of dimension `dimensione`. Without a unit the value is taken
 * in `unitaPredefinita` (the unit the field shows), or in the base unit of the dimension.
 */
export function leggi(testo: string, dimensione: Dimensione, unitaPredefinita?: string): Lettura {
  const pulito = testo
    .trim()
    .replace(/[−–]/g, '-') // typographic minus and dash
    .replace(/(\d)[\u202f\u2009\u00a0'](?=\d)/g, '$1'); // thin spaces and apostrophes as thousands
  if (pulito === '') return { ok: false, errore: 'vuoto' };

  const trovato = NUMERO.exec(pulito);
  if (!trovato) return { ok: false, errore: 'numero' };
  const [, segno, corpo = '', expE, expPotenza, expApice, resto = ''] = trovato;

  let valore = leggiCorpo(corpo);
  if (Number.isNaN(valore)) return { ok: false, errore: 'numero' };
  const esp = expE ?? expPotenza ?? (expApice ? [...expApice].map((c) => APICI[c]).join('') : undefined);
  if (esp !== undefined) valore *= 10 ** Number(esp);
  if (segno === '-') valore = -valore;

  const simbolo = resto.replace(/\s+/g, '').replace(/\*\*/g, '^');
  const def = DIMENSIONI[dimensione];
  const unita =
    simbolo === ''
      ? (def.accettate.find((un) => un.simbolo === unitaPredefinita) ?? def.base)
      : trovaUnita(dimensione, simbolo);
  if (!unita) {
    const altra = dimensioneDi(simbolo);
    return altra
      ? { ok: false, errore: 'unita_incompatibile', dimensioneTrovata: altra }
      : { ok: false, errore: 'unita_sconosciuta' };
  }
  const risultato = valore * unita.fattore;
  return Number.isFinite(risultato) ? { ok: true, valore: risultato } : { ok: false, errore: 'numero' };
}
