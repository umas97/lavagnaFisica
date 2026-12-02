// Store of the open board (SPEC §5.2): the document and its undo/redo history. The scene is
// changed only through `modifica`, so every change is recorded and saved automatically.
import { create } from 'zustand';
import type { Scena } from '../fisica/modello/scena';
import { nuovoDocumento } from '../documento/file';
import type { Documento, Vista } from '../documento/tipi';
import * as cr from './cronologia';
import { nuovoIdLavagna } from './id';
import { useInterfaccia } from './interfaccia';
import { tendi } from './tendi';
import { trasporta } from './trasporta';

/** Width of the window in CSS px, or undefined outside a browser (unit tests). */
export const larghezzaSchermo = (): number | undefined =>
  typeof window === 'undefined' ? undefined : window.innerWidth;

export interface StatoDocumento {
  /** Id of the board in the device's archive (IndexedDB). */
  readonly id: string;
  readonly documento: Documento;
  readonly cronologia: cr.Cronologia;
  /** A file of a future version opens read-only (SPEC §12.1). */
  readonly solaLettura: boolean;
  /** Bumped on every change worth saving (scene, title, view). */
  readonly revisione: number;

  /**
   * Changes the scene. Bodies resting on what changed follow it (decision 45) unless
   * `trasporta` is false; by default they do when "rest on surfaces" is on.
   */
  modifica(ricetta: cr.Ricetta, opzioni?: { readonly trasporta?: boolean; readonly tendi?: boolean }): void;
  iniziaGesto(): void;
  concludiGesto(): void;
  annullaGesto(): void;
  annulla(): void;
  ripeti(): void;
  rinomina(titolo: string): void;
  impostaVista(vista: Vista): void;
  /** Opens a document (from the archive, a file or a link): the history starts empty. */
  carica(id: string, documento: Documento, solaLettura?: boolean): void;
}

/**
 * Asked before any change of the scene: returns false to refuse it. The simulation uses it to
 * stop edits while it runs and ask what to do (SPEC §7.4).
 */
let guardiano: (() => boolean) | null = null;
export function impostaGuardiano(g: (() => boolean) | null): void {
  guardiano = g;
}
const permesso = () => !guardiano || guardiano();

function conScena(documento: Documento, scena: Scena): Documento {
  return scena === documento.scena
    ? documento
    : { ...documento, scena, metadati: { ...documento.metadati, modificato: new Date().toISOString() } };
}

export const useDocumento = create<StatoDocumento>()((set, get) => {
  /** Runs a history operation on the scene and stores the result. */
  const esegui = (operazione: (scena: Scena, c: cr.Cronologia) => cr.Esito, registraGesto = false) => {
    const { documento, cronologia, revisione } = get();
    const esito = operazione(documento.scena, cronologia);
    if (esito.scena === documento.scena && esito.cronologia === cronologia) return;
    const cambiata = esito.scena !== documento.scena;
    set({
      documento: conScena(documento, esito.scena),
      cronologia: esito.cronologia,
      revisione: cambiata || registraGesto ? revisione + 1 : revisione,
    });
  };

  return {
    id: nuovoIdLavagna(),
    documento: nuovoDocumento('', new Date(), larghezzaSchermo()),
    cronologia: cr.cronologiaVuota(),
    solaLettura: false,
    revisione: 0,

    modifica(ricetta, opzioni = {}) {
      if (get().solaLettura || !permesso()) return;
      const porta = opzioni.trasporta ?? useInterfaccia.getState().agganciaSuperfici;
      esegui((s, c) =>
        cr.modifica(s, c, (bozza) => {
          ricetta(bozza);
          if (porta) trasporta(s, bozza);
          if (opzioni.tendi ?? true) tendi(bozza);
        }),
      );
    },
    iniziaGesto() {
      if (!permesso()) return;
      set({ cronologia: cr.iniziaGesto(get().cronologia) });
    },
    concludiGesto() {
      set({ cronologia: cr.concludiGesto(get().cronologia) });
    },
    annullaGesto() {
      esegui(cr.annullaGesto);
    },
    annulla() {
      if (get().solaLettura || !permesso()) return;
      esegui(cr.annulla);
    },
    ripeti() {
      if (get().solaLettura || !permesso()) return;
      esegui(cr.ripeti);
    },
    rinomina(titolo) {
      const { documento, revisione } = get();
      if (titolo === documento.metadati.titolo) return;
      set({
        documento: {
          ...documento,
          metadati: { ...documento.metadati, titolo, modificato: new Date().toISOString() },
        },
        revisione: revisione + 1,
      });
    },
    impostaVista(vista) {
      const { documento, revisione } = get();
      // looking around an untouched empty board is not a reason to save it in the list
      const intatta = revisione === 0 && documento.scena.oggetti.length === 0;
      set({ documento: { ...documento, vista }, revisione: intatta ? revisione : revisione + 1 });
    },
    carica(id, documento, solaLettura = false) {
      set({ id, documento, solaLettura, cronologia: cr.cronologiaVuota(), revisione: 0 });
    },
  };
});
