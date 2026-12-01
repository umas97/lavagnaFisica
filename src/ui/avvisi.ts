// Short messages to the user (SPEC §15): plain Italian, never a raw technical error.
import { create } from 'zustand';
import type { ErroreDocumento } from '../documento/file';
import { t, type ChiaveTesto } from '../i18n';

export interface Avviso {
  readonly testo: string;
  /** Errors stay until dismissed; information disappears by itself. */
  readonly tipo: 'info' | 'errore';
  readonly titolo?: string;
}

export const useAvvisi = create<{ avviso: Avviso | null }>()(() => ({ avviso: null }));

export function mostraAvviso(avviso: Avviso): void {
  useAvvisi.setState({ avviso });
}

export function chiudiAvviso(): void {
  useAvvisi.setState({ avviso: null });
}

export function testoErroreDocumento(e: ErroreDocumento): string {
  return t(`apertura.errore.${e.codice}` as ChiaveTesto, { percorso: e.percorso ?? '' });
}

export function mostraErroreDocumento(e: ErroreDocumento): void {
  console.warn('Documento non aperto', e);
  mostraAvviso({ tipo: 'errore', titolo: t('apertura.erroreTitolo'), testo: testoErroreDocumento(e) });
}
