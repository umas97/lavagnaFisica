// Menu actions on files, links and images (SPEC §12.3, §12.4), with their messages.
import { codificaLink, frammentoPerLink } from '../documento/link';
import { t } from '../i18n';
import { lavagnaAttiva } from '../lavagna/attiva';
import { apriTesto } from '../stato/apri';
import { useDocumento } from '../stato/documento';
import { mostraAvviso, mostraErroreDocumento } from './avvisi';
import { collegaFile, nomeFile, salvaFile, scarica, scegliFile, titoloDaNomeFile } from './fileLocali';

export async function apriFile(): Promise<void> {
  const scelto = await scegliFile();
  if (!scelto) return;
  await apriTestoFile(scelto.testo, scelto.nome);
  collegaFile(scelto.maniglia);
}

/** Opens the text of a file (from the picker, the file handler or the boards list). */
export async function apriTestoFile(testo: string, nome: string): Promise<boolean> {
  const esito = await apriTesto(testo, titoloDaNomeFile(nome));
  if (!esito.ok) {
    mostraErroreDocumento(esito.errore);
    return false;
  }
  if (esito.solaLettura) mostraAvviso({ tipo: 'info', testo: t('apertura.solaLettura') });
  return true;
}

export async function salva(chiedi: boolean): Promise<void> {
  try {
    if (await salvaFile(chiedi)) mostraAvviso({ tipo: 'info', testo: t('file.salvato') });
  } catch (e) {
    console.error(e);
    mostraAvviso({ tipo: 'errore', testo: t('file.erroreSalvataggio') });
  }
}

/** The full share link of the open board (SPEC §12.4). */
export async function linkCorrente(): Promise<string> {
  const dati = await codificaLink(useDocumento.getState().documento);
  return `${location.origin}${location.pathname}${frammentoPerLink(dati)}`;
}

export async function esportaPng(): Promise<void> {
  const l = lavagnaAttiva();
  if (!l) return;
  const c = l.camera();
  // the current view at twice its size: sharp on a projector and in a document
  const blob = await l.immagine({
    larghezza: c.larghezza,
    altezza: c.altezza,
    densita: 2,
    griglia: true,
    tutta: false,
  });
  if (blob) scarica(blob, nomeFile(useDocumento.getState().documento.metadati.titolo, '.png'));
}
