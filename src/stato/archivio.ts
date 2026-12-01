// The boards saved on the device (SPEC §12.2): IndexedDB, written directly (a small promise
// wrapper, no dependency). Each record holds the serialised document as text — the same bytes
// as a .lavagna file, so reading it back goes through the same validation and migrations — plus a
// small PNG preview for the list.

const NOME_DB = 'lavagna-fisica';
const VERSIONE_DB = 1;
const LAVAGNE = 'lavagne';
const META = 'meta';

export interface VoceArchivio {
  readonly id: string;
  readonly titolo: string;
  /** ISO 8601, for sorting the list. */
  readonly modificato: string;
  /** The serialised document (src/documento/file.ts → serializza). */
  readonly testo: string;
  /**
   * PNG preview. Bytes, not a Blob: WebKit refuses Blobs in IndexedDB in some contexts (private
   * browsing, the Playwright build), and a failed preview must never cost the save.
   */
  readonly anteprima?: ArrayBuffer;
}

/** What the list shows: everything but the document text. */
export type Sommario = Omit<VoceArchivio, 'testo'>;

let aperto: Promise<IDBDatabase> | null = null;

function richiesta<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error ?? new Error('IndexedDB'));
  });
}

function apri(): Promise<IDBDatabase> {
  aperto ??= new Promise<IDBDatabase>((ok, ko) => {
    const r = indexedDB.open(NOME_DB, VERSIONE_DB);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(LAVAGNE)) db.createObjectStore(LAVAGNE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    r.onsuccess = () => {
      const db = r.result;
      // another tab upgrading the database: let it, and reopen on the next call
      db.onversionchange = () => {
        db.close();
        aperto = null;
      };
      ok(db);
    };
    r.onerror = () => {
      aperto = null;
      ko(r.error ?? new Error('IndexedDB'));
    };
    r.onblocked = () => console.warn('IndexedDB bloccato da un’altra scheda');
  });
  return aperto;
}

async function negozio(nome: string, modo: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await apri();
  return db.transaction(nome, modo).objectStore(nome);
}

export async function salvaVoce(voce: VoceArchivio): Promise<void> {
  try {
    await richiesta((await negozio(LAVAGNE, 'readwrite')).put(voce));
  } catch (errore) {
    if (!voce.anteprima) throw errore;
    // the board matters, its picture does not: save it without the preview
    const { anteprima: _anteprima, ...senza } = voce;
    await richiesta((await negozio(LAVAGNE, 'readwrite')).put(senza));
  }
  await impostaUltima(voce.id);
}

export async function leggiVoce(id: string): Promise<VoceArchivio | undefined> {
  const s = await negozio(LAVAGNE, 'readonly');
  return (await richiesta(s.get(id))) as VoceArchivio | undefined;
}

export async function eliminaVoce(id: string): Promise<void> {
  const s = await negozio(LAVAGNE, 'readwrite');
  await richiesta(s.delete(id));
}

/** All boards, most recently changed first, without their documents. */
export async function elencoVoci(): Promise<Sommario[]> {
  const s = await negozio(LAVAGNE, 'readonly');
  const tutte = (await richiesta(s.getAll())) as VoceArchivio[];
  return tutte
    .map(({ testo: _testo, ...sommario }) => sommario)
    .sort((a, b) => b.modificato.localeCompare(a.modificato));
}

/** The board open last: it reopens at the next start (SPEC §2.3). */
export async function leggiUltima(): Promise<string | undefined> {
  const s = await negozio(META, 'readonly');
  return (await richiesta(s.get('ultima'))) as string | undefined;
}

export async function impostaUltima(id: string): Promise<void> {
  const s = await negozio(META, 'readwrite');
  await richiesta(s.put(id, 'ultima'));
}

/** Asks the browser not to clear the data by itself (SPEC §12.2). Best effort. */
export async function chiediPersistenza(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted()))
      await navigator.storage.persist();
  } catch {
    // not supported, or refused: the data are still saved, only less protected
  }
}
