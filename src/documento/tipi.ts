// The .lavagna document (SPEC §12.1): what is written to files, to IndexedDB and into links.
// The scene types live in src/fisica/modello/; the Valibot schema in ./schema.ts is checked by the
// compiler against these types, so the two can never diverge (STATO.md, decision 13).
import type { Vec2 } from '../fisica/modello/vettore';
import type { Scena } from '../fisica/modello/scena';

export const FORMATO = 'lavagna-fisica';
export const MIME = 'application/vnd.lavagna-fisica+json';
export const ESTENSIONE = '.lavagna';

export interface Metadati {
  titolo: string;
  autore?: string;
  /** ISO 8601 date-time. */
  creato: string;
  /** ISO 8601 date-time. */
  modificato: string;
}

/** What the screen was looking at: device-independent (the width in metres, not pixels). */
export interface Camera {
  /** World point at the centre of the screen, m. */
  centro: Vec2;
  /** World width shown across the board, m. */
  larghezza: number;
}

export interface Vista {
  camera: Camera;
}

export interface Documento {
  formato: typeof FORMATO;
  /** Schema version (integer). Every change of schema has a migration (./migrazioni.ts). */
  versione: number;
  metadati: Metadati;
  scena: Scena;
  vista: Vista;
}
