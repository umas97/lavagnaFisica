// Automatic save (SPEC §2.3): every change reaches IndexedDB within half a second, and pending
// work is flushed when the page is hidden or before a PWA update.
import { create } from 'zustand';
import { serializza } from '../documento/file';
import { registraPrimaDiAggiornare } from '../pwa/registra';
import { salvaVoce } from './archivio';
import { useDocumento } from './documento';

/** Delay between a change and its save, ms (SPEC §2.3 asks for at most 1 s). */
export const RITARDO_SALVATAGGIO_MS = 500;
/** Previews are expensive compared with a save: at most one every few seconds. */
const INTERVALLO_ANTEPRIMA_MS = 4000;

export type StatoSalvataggio = 'salvato' | 'in_attesa' | 'errore';

export const useSalvataggio = create<{ stato: StatoSalvataggio }>()(() => ({ stato: 'salvato' }));

let generaAnteprima: (() => Promise<Blob | undefined>) | null = null;
/** The board registers how to draw its preview (src/lavagna/anteprima.ts). */
export function registraAnteprima(genera: (() => Promise<Blob | undefined>) | null): void {
  generaAnteprima = genera;
}

let timer: ReturnType<typeof setTimeout> | undefined;
let salvata = { id: '', revisione: 0 };
let anteprima: { id: string; quando: number; dati: ArrayBuffer | undefined } = {
  id: '',
  quando: 0,
  dati: undefined,
};
let inCorso: Promise<void> = Promise.resolve();

async function preparaAnteprima(id: string, forzata: boolean): Promise<ArrayBuffer | undefined> {
  const ora = Date.now();
  if (!generaAnteprima) return anteprima.id === id ? anteprima.dati : undefined;
  if (!forzata && anteprima.id === id && ora - anteprima.quando < INTERVALLO_ANTEPRIMA_MS)
    return anteprima.dati;
  try {
    anteprima = { id, quando: ora, dati: await (await generaAnteprima())?.arrayBuffer() };
  } catch {
    // no preview is not a reason to lose the save
  }
  return anteprima.dati;
}

/** Saves the open board now, if it changed since the last save. */
export function salvaOra(opzioni: { anteprimaFresca?: boolean } = {}): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  inCorso = inCorso.then(async () => {
    const { id, documento, revisione } = useDocumento.getState();
    if (revisione === 0 || (salvata.id === id && salvata.revisione === revisione)) {
      useSalvataggio.setState({ stato: 'salvato' });
      return;
    }
    try {
      const dati = await preparaAnteprima(id, opzioni.anteprimaFresca ?? false);
      await salvaVoce({
        id,
        titolo: documento.metadati.titolo,
        modificato: documento.metadati.modificato,
        testo: serializza(documento),
        ...(dati ? { anteprima: dati } : {}),
      });
      salvata = { id, revisione };
      const adesso = useDocumento.getState();
      useSalvataggio.setState({
        stato: adesso.id === id && adesso.revisione === revisione ? 'salvato' : 'in_attesa',
      });
    } catch (errore) {
      console.error('Salvataggio automatico non riuscito', errore);
      useSalvataggio.setState({ stato: 'errore' });
    }
  });
  return inCorso;
}

/** Starts watching the open board. Returns the function that stops it. */
export function avviaSalvataggioAutomatico(): () => void {
  const via = useDocumento.subscribe((stato, prima) => {
    if (stato.id !== prima.id) {
      // another board was opened: the previous one was saved before switching (see apri.ts)
      salvata = { id: stato.id, revisione: stato.revisione };
      return;
    }
    if (stato.revisione === prima.revisione) return;
    useSalvataggio.setState({ stato: 'in_attesa' });
    timer ??= setTimeout(() => void salvaOra(), RITARDO_SALVATAGGIO_MS);
  });
  const nascosta = () => {
    if (document.visibilityState === 'hidden') void salvaOra();
  };
  const esci = () => void salvaOra();
  document.addEventListener('visibilitychange', nascosta);
  window.addEventListener('pagehide', esci);
  const viaAggiornamento = registraPrimaDiAggiornare(() => salvaOra());
  return () => {
    via();
    document.removeEventListener('visibilitychange', nascosta);
    window.removeEventListener('pagehide', esci);
    viaAggiornamento();
  };
}
