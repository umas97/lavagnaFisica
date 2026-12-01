// Opening and saving .lavagna files (SPEC §12.3). With the File System Access API (Chrome/Edge
// desktop) the file stays linked and «Salva» overwrites it; elsewhere saving downloads a copy and
// opening uses <input type=file>.
import { ESTENSIONE, MIME } from '../documento/tipi';
import { serializza } from '../documento/file';
import { t } from '../i18n';
import { useDocumento } from '../stato/documento';

// The File System Access API is not in TypeScript's DOM library: the few calls used here.
interface ManigliaFile {
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(dati: Blob | string): Promise<void>; close(): Promise<void> }>;
}
interface FinestraConFile {
  showOpenFilePicker?(o: unknown): Promise<ManigliaFile[]>;
  showSaveFilePicker?(o: unknown): Promise<ManigliaFile>;
}

const TIPI_FILE = [{ description: 'Lavagna di Fisica', accept: { [MIME]: [ESTENSIONE] } }];

/** The file linked to each open board (by board id), for «Salva». */
const collegati = new Map<string, ManigliaFile>();

const finestra = () => window as unknown as FinestraConFile;

function annullato(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

/** A file name from the title: no characters that file systems refuse. */
export function nomeFile(titolo: string, estensione: string): string {
  const pulito = [...titolo]
    .map((c) => (c.charCodeAt(0) < 32 ? ' ' : c))
    .join('')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return (pulito || t('file.nomePredefinito')) + estensione;
}

export function scarica(blob: Blob, nome: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Lets the user choose a file; resolves with its text and name, or null if cancelled. */
export async function scegliFile(): Promise<{ testo: string; nome: string; maniglia?: ManigliaFile } | null> {
  const f = finestra();
  if (f.showOpenFilePicker) {
    try {
      const [maniglia] = await f.showOpenFilePicker({ types: TIPI_FILE, multiple: false });
      if (!maniglia) return null;
      const file = await maniglia.getFile();
      return { testo: await file.text(), nome: file.name, maniglia };
    } catch (e) {
      if (annullato(e)) return null;
      throw e;
    }
  }
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    // phones often do not know the .lavagna type: accept JSON too
    input.accept = `${ESTENSIONE},${MIME},application/json`;
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return ok(null);
      void file.text().then((testo) => ok({ testo, nome: file.name }));
    });
    input.addEventListener('cancel', () => ok(null));
    input.click();
  });
}

/** Links the file just opened to the board now on screen. */
export function collegaFile(maniglia: ManigliaFile | undefined): void {
  if (maniglia) collegati.set(useDocumento.getState().id, maniglia);
}

export const titoloDaNomeFile = (nome: string): string => nome.replace(/\.(lavagna|json)$/i, '');

/** «Salva» (or «Salva con nome» with `chiedi`). Resolves false if the user cancelled. */
export async function salvaFile(chiedi: boolean): Promise<boolean> {
  const { id, documento } = useDocumento.getState();
  const testo = serializza(documento);
  const nome = nomeFile(documento.metadati.titolo, ESTENSIONE);
  const f = finestra();
  if (!f.showSaveFilePicker) {
    scarica(new Blob([testo], { type: MIME }), nome);
    return true;
  }
  try {
    let maniglia = chiedi ? undefined : collegati.get(id);
    maniglia ??= await f.showSaveFilePicker({ suggestedName: nome, types: TIPI_FILE });
    const scrittura = await maniglia.createWritable();
    await scrittura.write(new Blob([testo], { type: MIME }));
    await scrittura.close();
    collegati.set(id, maniglia);
    return true;
  } catch (e) {
    if (annullato(e)) return false;
    throw e;
  }
}
