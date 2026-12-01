// A computed value as shown (SPEC §2.1): exact values as numbers, integrated ones with «≈»,
// undetermined and invalid ones never as a plain number.
import type { Esattezza } from '../fisica/esattezza';
import { formatta, type OpzioniFormato } from './formatta';
import type { Dimensione } from './unita';

export interface ValoreMostrato {
  readonly testo: string;
  readonly esattezza: Esattezza;
}

export const TESTO_INDETERMINATA = 'indeterminata';
export const TESTO_NON_VALIDA = '—';

export function formattaGrandezza(
  valore: number,
  esattezza: Esattezza,
  dimensione: Dimensione,
  opzioni: OpzioniFormato = {},
): ValoreMostrato {
  switch (esattezza) {
    case 'esatta':
      return { testo: formatta(valore, dimensione, opzioni).testo, esattezza };
    case 'integrata':
      return { testo: `≈ ${formatta(valore, dimensione, opzioni).testo}`, esattezza };
    case 'indeterminata':
      return { testo: TESTO_INDETERMINATA, esattezza };
    case 'non_valida':
      return { testo: TESTO_NON_VALIDA, esattezza };
  }
}
