// Reading and writing .lavagna documents (SPEC §12.1). Reading never throws: an invalid file is
// refused with a structured error (the UI turns it into Italian text), a file from a future
// version opens read-only if the current schema can still understand it.
import * as v from 'valibot';
import { scenaVuota } from '../fisica/modello/scena';
import { migra, VERSIONE_CORRENTE, type Grezzo, type Migrazione, MIGRAZIONI } from './migrazioni';
import { SchemaDocumento } from './schema';
import { FORMATO, type Documento } from './tipi';

export type CodiceErrore =
  'json' | 'formato' | 'versione' | 'migrazione' | 'schema' | 'futuro_non_leggibile' | 'link';

export interface ErroreDocumento {
  readonly codice: CodiceErrore;
  /** Where the first problem is, for example "scena.oggetti[3].massa". */
  readonly percorso?: string;
  /** Technical detail for the console and "Copia i dettagli", never shown raw (SPEC §15). */
  readonly dettaglio?: string;
}

export type EsitoLettura =
  | { readonly ok: true; readonly documento: Documento; readonly solaLettura: boolean }
  | { readonly ok: false; readonly errore: ErroreDocumento };

/** Width of the world shown by a new board, m (laboratory scale). */
export const LARGHEZZA_INIZIALE = 10;
/** On a phone the board shows less, so a new block is about 60 px and not 25 (decision 37). */
export const LARGHEZZA_INIZIALE_TELEFONO = 4;
/** Screens narrower than this (CSS px) count as phones. */
export const SCHERMO_TELEFONO = 600;

/** Visible width of a new board on a screen `larghezzaSchermo` CSS px wide. */
export function larghezzaIniziale(larghezzaSchermo?: number): number {
  return larghezzaSchermo !== undefined && larghezzaSchermo < SCHERMO_TELEFONO
    ? LARGHEZZA_INIZIALE_TELEFONO
    : LARGHEZZA_INIZIALE;
}

/** A new, empty document. `larghezzaSchermo` (CSS px) picks the starting view. */
export function nuovoDocumento(titolo: string, ora: Date, larghezzaSchermo?: number): Documento {
  const adesso = ora.toISOString();
  return {
    formato: FORMATO,
    versione: VERSIONE_CORRENTE,
    metadati: { titolo, creato: adesso, modificato: adesso },
    scena: scenaVuota(),
    vista: { camera: { centro: { x: 0, y: 0 }, larghezza: larghezzaIniziale(larghezzaSchermo) } },
  };
}

/** Pretty JSON with the top-level keys in a fixed, readable order. */
export function serializza(documento: Documento): string {
  const { formato, versione, metadati, scena, vista } = documento;
  return `${JSON.stringify({ formato, versione, metadati, scena, vista }, null, 2)}\n`;
}

/** Options for tests: a different migration chain and current version. */
export interface OpzioniLettura {
  readonly migrazioni?: readonly Migrazione[];
  readonly versioneCorrente?: number;
}

function errore(
  codice: CodiceErrore,
  extra: { percorso?: string | undefined; dettaglio?: string | undefined } = {},
): EsitoLettura {
  const e: { codice: CodiceErrore; percorso?: string; dettaglio?: string } = { codice };
  if (extra.percorso !== undefined) e.percorso = extra.percorso;
  if (extra.dettaglio !== undefined) e.dettaglio = extra.dettaglio;
  return { ok: false, errore: e };
}

/** "scena.oggetti[3].massa" from a Valibot issue path. */
function percorsoLeggibile(issue: v.BaseIssue<unknown>): string | undefined {
  if (!issue.path?.length) return undefined;
  let testo = '';
  for (const passo of issue.path) {
    const chiave: unknown = passo.key;
    if (typeof chiave === 'number') testo += `[${chiave}]`;
    else testo += testo === '' ? String(chiave) : `.${String(chiave)}`;
  }
  return testo;
}

function isOggetto(valore: unknown): valore is Grezzo {
  return typeof valore === 'object' && valore !== null && !Array.isArray(valore);
}

/** Validates an already parsed JSON value. Exported for links, which share the same path. */
export function leggiOggetto(grezzo: unknown, opzioni: OpzioniLettura = {}): EsitoLettura {
  const corrente = opzioni.versioneCorrente ?? VERSIONE_CORRENTE;
  try {
    if (!isOggetto(grezzo) || grezzo.formato !== FORMATO) return errore('formato');
    const versione = grezzo.versione;
    if (typeof versione !== 'number' || !Number.isInteger(versione) || versione < 1) {
      return errore('versione');
    }

    let documento: Grezzo = grezzo;
    if (versione < corrente) {
      try {
        documento = migra(grezzo, versione, opzioni.migrazioni ?? MIGRAZIONI, corrente);
      } catch (e) {
        return errore('migrazione', { dettaglio: e instanceof Error ? e.message : String(e) });
      }
    }

    const esito = v.safeParse(SchemaDocumento, documento);
    if (esito.success) {
      return { ok: true, documento: esito.output, solaLettura: versione > corrente };
    }
    const primo = esito.issues[0];
    return errore(versione > corrente ? 'futuro_non_leggibile' : 'schema', {
      percorso: percorsoLeggibile(primo),
      dettaglio: primo.message,
    });
  } catch (e) {
    // Defensive: nothing above should throw, but a document must never crash the app (SPEC §12.1)
    return errore('schema', { dettaglio: e instanceof Error ? e.message : String(e) });
  }
}

/** Reads the text of a .lavagna file. Never throws. */
export function leggiDocumento(testo: string, opzioni: OpzioniLettura = {}): EsitoLettura {
  let grezzo: unknown;
  try {
    grezzo = JSON.parse(testo);
  } catch (e) {
    return errore('json', { dettaglio: e instanceof Error ? e.message : String(e) });
  }
  return leggiOggetto(grezzo, opzioni);
}
