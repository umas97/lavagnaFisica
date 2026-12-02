// Schema versions and migrations (SPEC §12.1): every change of schema bumps VERSIONE_CORRENTE and
// adds a migration from the previous version, so files written by any older release still open.
//
// Each change must: add `{ da: n, migra }` below and bump VERSIONE_CORRENTE; save a file of the
// old version in tests/fixtures/ and test that it opens (test 31). The chain itself is also
// tested with injected migrations (tests/unit/documento-file.test.ts).

export const VERSIONE_CORRENTE = 3;

/** A raw, not yet validated document object. */
export type Grezzo = Record<string, unknown>;

export interface Migrazione {
  /** Version this migration reads; it returns the document at version `da + 1`. */
  readonly da: number;
  readonly migra: (documento: Grezzo) => Grezzo;
}

const isGrezzo = (x: unknown): x is Grezzo => typeof x === 'object' && x !== null && !Array.isArray(x);

const BODY_TYPES = new Set(['punto', 'blocco', 'disco', 'asta', 'poligono']);

/** A, B, …, Z, AA, AB, …: the n-th letter name. */
function letteraN(n: number): string {
  let nome = '';
  let k = n;
  do {
    nome = String.fromCharCode(65 + (k % 26)) + nome;
    k = Math.floor(k / 26) - 1;
  } while (k >= 0);
  return nome;
}

/**
 * Version 1 → 2 (STATO.md decisions 38, 40, 42):
 *  - an inclined plane's `mobile` + `massa` become `cuneo: { massa, lettera } | null`: a fixed
 *    plane has no mass, a movable wedge gets the first letter not used by a body;
 *  - the scene gets `parametri.assiPiano` = 'giu' (x′ down the slope, as before).
 * Anything it does not recognise is left alone for the schema to judge.
 */
function da1a2(documento: Grezzo): Grezzo {
  const scena = documento.scena;
  if (!isGrezzo(scena)) return documento;
  const oggetti = Array.isArray(scena.oggetti) ? (scena.oggetti as unknown[]) : null;
  const usati = new Set(
    (oggetti ?? [])
      .filter((o): o is Grezzo => isGrezzo(o) && BODY_TYPES.has(String(o.tipo)))
      .map((o) => o.nome),
  );
  let n = 0;
  const lettera = () => {
    while (usati.has(letteraN(n))) n++;
    const l = letteraN(n);
    usati.add(l);
    return l;
  };
  const nuovi = oggetti?.map((o) => {
    if (!isGrezzo(o) || o.tipo !== 'piano_inclinato') return o;
    const { mobile, massa, ...resto } = o;
    return { ...resto, cuneo: mobile === true ? { massa, lettera: lettera() } : null };
  });
  const parametri = isGrezzo(scena.parametri) ? { assiPiano: 'giu', ...scena.parametri } : scena.parametri;
  return { ...documento, scena: { ...scena, ...(nuovi ? { oggetti: nuovi } : {}), parametri } };
}

/**
 * Version 2 → 3 (Phase 3, STATO.md decision 52): the scene gets the coefficient of restitution
 * (1, elastic) and the drag of the medium (none). Applied forces without `intervallo` act always,
 * as before.
 */
function da2a3(documento: Grezzo): Grezzo {
  const scena = documento.scena;
  if (!isGrezzo(scena) || !isGrezzo(scena.parametri)) return documento;
  const parametri = { restituzione: 1, mezzo: { tipo: 'nessuno', coefficiente: 0 }, ...scena.parametri };
  return { ...documento, scena: { ...scena, parametri } };
}

export const MIGRAZIONI: readonly Migrazione[] = [
  { da: 1, migra: da1a2 },
  { da: 2, migra: da2a3 },
];

export class MigrazioneMancante extends Error {
  constructor(readonly versione: number) {
    super(`No migration from schema version ${versione}`);
  }
}

/**
 * Brings `grezzo` from version `versione` up to version `verso`, one migration at a time.
 * Each step also writes the new `versione` into the document. Throws MigrazioneMancante if a step
 * is missing; a migration may throw on documents it cannot understand.
 */
export function migra(
  grezzo: Grezzo,
  versione: number,
  migrazioni: readonly Migrazione[] = MIGRAZIONI,
  verso: number = VERSIONE_CORRENTE,
): Grezzo {
  let documento = grezzo;
  for (let corrente = versione; corrente < verso; corrente++) {
    const passo = migrazioni.find((m) => m.da === corrente);
    if (!passo) throw new MigrazioneMancante(corrente);
    documento = { ...passo.migra(documento), versione: corrente + 1 };
  }
  return documento;
}
