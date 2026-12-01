// Share links (SPEC §12.4): `<base>#s=<dati>`, where <dati> is the document as minified JSON,
// compressed with CompressionStream("deflate-raw") and encoded in base64url without padding.
// The scene travels in the fragment, so it never reaches any server.
//
// Payload: the whole document except the two metadata dates, which are meaningless to the
// receiver (opening a link creates a new board, dated now). The view is kept: an exercise should
// open framed as its author left it. Numbers are never rounded or altered.
import { leggiOggetto, type EsitoLettura } from './file';
import type { Documento } from './tipi';

/** Above this many characters the app warns that the link may not work everywhere (§12.4). */
export const LINK_LUNGO = 8000;
/** A decoded link larger than this is refused (protection against decompression bombs). */
const MASSIMO_DECOMPRESSO = 8 * 1024 * 1024;

const PARAMETRO = 's';

async function trasforma(byte: Uint8Array, trasformazione: CompressionStream | DecompressionStream) {
  const flusso = new Blob([byte as BlobPart]).stream().pipeThrough(trasformazione);
  const lettore = flusso.getReader();
  const pezzi: Uint8Array[] = [];
  let totale = 0;
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    totale += value.length;
    if (totale > MASSIMO_DECOMPRESSO) {
      await lettore.cancel();
      throw new Error('Decoded link too large');
    }
    pezzi.push(value);
  }
  const risultato = new Uint8Array(totale);
  let posizione = 0;
  for (const pezzo of pezzi) {
    risultato.set(pezzo, posizione);
    posizione += pezzo.length;
  }
  return risultato;
}

function inBase64url(byte: Uint8Array): string {
  let binario = '';
  const BLOCCO = 0x8000;
  for (let i = 0; i < byte.length; i += BLOCCO) {
    binario += String.fromCharCode(...byte.subarray(i, i + BLOCCO));
  }
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function daBase64url(testo: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(testo) || testo.length % 4 === 1) throw new Error('Not base64url');
  const binario = atob(testo.replace(/-/g, '+').replace(/_/g, '/'));
  const byte = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) byte[i] = binario.charCodeAt(i);
  return byte;
}

/** Encodes a document as the data of a link fragment. */
export async function codificaLink(documento: Documento): Promise<string> {
  const { creato: _creato, modificato: _modificato, ...metadati } = documento.metadati;
  const carico = { ...documento, metadati };
  const json = new TextEncoder().encode(JSON.stringify(carico));
  return inBase64url(await trasforma(json, new CompressionStream('deflate-raw')));
}

/** Decodes the data of a link fragment. Never throws; `ora` dates the new board. */
export async function decodificaLink(dati: string, ora: Date = new Date()): Promise<EsitoLettura> {
  let grezzo: unknown;
  try {
    const byte = await trasforma(daBase64url(dati), new DecompressionStream('deflate-raw'));
    grezzo = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(byte));
  } catch (e) {
    return { ok: false, errore: { codice: 'link', dettaglio: e instanceof Error ? e.message : String(e) } };
  }
  if (typeof grezzo === 'object' && grezzo !== null && !Array.isArray(grezzo)) {
    const metadati: unknown = (grezzo as Record<string, unknown>).metadati;
    if (typeof metadati === 'object' && metadati !== null && !Array.isArray(metadati)) {
      const adesso = ora.toISOString();
      grezzo = { ...grezzo, metadati: { ...metadati, creato: adesso, modificato: adesso } };
    }
  }
  return leggiOggetto(grezzo);
}

/** The link data in a location hash ("#s=…", possibly among other parameters), or null. */
export function datiDalFrammento(hash: string): string | null {
  const dati = new URLSearchParams(hash.replace(/^#/, '')).get(PARAMETRO);
  return dati === null || dati === '' ? null : dati;
}

/** The fragment to append to the app address. */
export function frammentoPerLink(dati: string): string {
  return `#${PARAMETRO}=${dati}`;
}
