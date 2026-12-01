// Opening boards (SPEC §2.3, §12): from the archive, from a file, from a link, or a new one.
// Opening a link or a file never overwrites the current board: it always creates a new one.
import { leggiDocumento, nuovoDocumento, serializza, type ErroreDocumento } from '../documento/file';
import { datiDalFrammento, decodificaLink } from '../documento/link';
import type { Documento } from '../documento/tipi';
import { leggiUltima, leggiVoce, salvaVoce, impostaUltima } from './archivio';
import { larghezzaSchermo, useDocumento } from './documento';
import { nuovoIdLavagna } from './id';
import { useInterfaccia } from './interfaccia';
import { salvaOra } from './salvataggio';

export type EsitoApertura = { ok: true; solaLettura: boolean } | { ok: false; errore: ErroreDocumento };

function mostra(id: string, documento: Documento, solaLettura: boolean): void {
  useInterfaccia.getState().imposta({ selezione: [], testoInModifica: null, strumento: 'selezione' });
  useDocumento.getState().carica(id, documento, solaLettura);
}

/** Opens a document as a brand-new board and saves it at once. */
async function apriComeNuova(documento: Documento, solaLettura: boolean): Promise<void> {
  await salvaOra();
  mostra(nuovoIdLavagna(), documento, solaLettura);
  // revisione 1: the new board is worth saving even before it is touched
  useDocumento.setState({ revisione: 1 });
  await salvaOra({ anteprimaFresca: true });
}

export async function nuovaLavagna(): Promise<void> {
  await salvaOra();
  mostra(nuovoIdLavagna(), nuovoDocumento('', new Date(), larghezzaSchermo()), false);
}

/** Opens the text of a .lavagna file. */
export async function apriTesto(testo: string, titoloDiRiserva = ''): Promise<EsitoApertura> {
  const esito = leggiDocumento(testo);
  if (!esito.ok) return esito;
  const documento = esito.documento.metadati.titolo
    ? esito.documento
    : { ...esito.documento, metadati: { ...esito.documento.metadati, titolo: titoloDiRiserva } };
  await apriComeNuova(documento, esito.solaLettura);
  return { ok: true, solaLettura: esito.solaLettura };
}

/** Opens the scene carried by a link fragment (#s=…), if there is one. */
export async function apriLink(hash: string): Promise<EsitoApertura | null> {
  const dati = datiDalFrammento(hash);
  if (dati === null) return null;
  const esito = await decodificaLink(dati);
  if (!esito.ok) return esito;
  await apriComeNuova(esito.documento, esito.solaLettura);
  return { ok: true, solaLettura: esito.solaLettura };
}

export async function apriDaArchivio(id: string): Promise<EsitoApertura> {
  const voce = await leggiVoce(id);
  if (!voce) return { ok: false, errore: { codice: 'json', dettaglio: 'non trovata' } };
  const esito = leggiDocumento(voce.testo);
  if (!esito.ok) return esito;
  await salvaOra();
  mostra(id, esito.documento, esito.solaLettura);
  await impostaUltima(id);
  return { ok: true, solaLettura: esito.solaLettura };
}

/** At start: the board open last time, or a new one (SPEC §2.3). */
export async function apriUltima(): Promise<void> {
  try {
    const id = await leggiUltima();
    if (id && (await apriDaArchivio(id)).ok) return;
  } catch (errore) {
    console.error('Archivio non leggibile', errore);
  }
  mostra(nuovoIdLavagna(), nuovoDocumento('', new Date(), larghezzaSchermo()), false);
}

/** Copies a saved board under a new id, with «(copia)» after the title. */
export async function duplicaVoce(id: string, suffisso: string): Promise<void> {
  const voce = await leggiVoce(id);
  if (!voce) return;
  const esito = leggiDocumento(voce.testo);
  if (!esito.ok) return;
  const ora = new Date().toISOString();
  const documento: Documento = {
    ...esito.documento,
    metadati: {
      ...esito.documento.metadati,
      titolo: `${voce.titolo} ${suffisso}`.trim(),
      creato: ora,
      modificato: ora,
    },
  };
  const ultima = await leggiUltima();
  await salvaVoce({
    id: nuovoIdLavagna(),
    titolo: documento.metadati.titolo,
    modificato: ora,
    testo: serializza(documento),
    ...(voce.anteprima ? { anteprima: voce.anteprima } : {}),
  });
  // duplicating does not change which board reopens at start
  if (ultima) await impostaUltima(ultima);
}
