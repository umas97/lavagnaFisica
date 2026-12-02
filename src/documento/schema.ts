// Runtime validation of documents (SPEC §12.1) with Valibot (STATO.md, decision 13). The schema
// is written once here; the compile-time assertions at the bottom make `tsc` fail if what it
// accepts and the TypeScript types in src/fisica/modello/ and ./tipi.ts ever diverge.
import * as v from 'valibot';
import { COLORI_ANNOTAZIONE } from '../fisica/modello/annotazioni';
import { DISTRIBUZIONI } from '../fisica/modello/corpi';
import { riferimenti, SCALE, TIPI_MEZZO, type Scena } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { FORMATO, type Documento } from './tipi';

// --- Building blocks ---

const finito = v.pipe(v.number(), v.finite());
const positivo = v.pipe(v.number(), v.finite(), v.gtValue(0));
const nonNegativo = v.pipe(v.number(), v.finite(), v.minValue(0));
const id = v.pipe(v.string(), v.nonEmpty());

export const SchemaVec2 = v.object({ x: finito, y: finito });

// --- Bodies (§6.1) ---

const CAMPI_CORPO = {
  id,
  nome: v.string(),
  massa: positivo,
  carica: finito,
  fisso: v.boolean(),
  rotazioneBloccata: v.boolean(),
  inerziaManuale: v.nullable(positivo),
  posizione: SchemaVec2,
  angolo: finito,
  velocita: SchemaVec2,
  velocitaAngolare: finito,
};

const SchemaPunto = v.object({ tipo: v.literal('punto'), ...CAMPI_CORPO, raggioGrafico: positivo });
const SchemaBlocco = v.object({
  tipo: v.literal('blocco'),
  ...CAMPI_CORPO,
  larghezza: positivo,
  altezza: positivo,
});
const SchemaDisco = v.object({
  tipo: v.literal('disco'),
  ...CAMPI_CORPO,
  raggio: positivo,
  distribuzione: v.picklist(DISTRIBUZIONI),
});
const SchemaAsta = v.object({ tipo: v.literal('asta'), ...CAMPI_CORPO, lunghezza: positivo });
const SchemaPoligono = v.object({
  tipo: v.literal('poligono'),
  ...CAMPI_CORPO,
  vertici: v.pipe(v.array(SchemaVec2), v.minLength(3)),
});

// --- Surfaces (§6.2) ---

const SchemaMateriale = v.object({
  muStatico: nonNegativo,
  muDinamico: nonNegativo,
  liscia: v.boolean(),
});

const CAMPI_SUPERFICIE = {
  id,
  nome: v.string(),
  materiale: SchemaMateriale,
};

const SchemaSuolo = v.object({ tipo: v.literal('suolo'), ...CAMPI_SUPERFICIE, quota: finito });
const SchemaPianoInclinato = v.object({
  tipo: v.literal('piano_inclinato'),
  ...CAMPI_SUPERFICIE,
  posizione: SchemaVec2,
  angolo: v.pipe(v.number(), v.gtValue(0), v.ltValue(Math.PI / 2)),
  lunghezza: positivo,
  verso: v.picklist(['destra', 'sinistra']),
  cuneo: v.nullable(
    v.object({ massa: positivo, lettera: v.pipe(v.string(), v.minLength(1), v.maxLength(4)) }),
  ),
});
const SchemaParete = v.object({
  tipo: v.literal('parete'),
  ...CAMPI_SUPERFICIE,
  posizione: SchemaVec2,
  altezza: positivo,
  lato: v.picklist(['destra', 'sinistra']),
});
const SchemaSegmento = v.pipe(
  v.object({ tipo: v.literal('segmento'), ...CAMPI_SUPERFICIE, a: SchemaVec2, b: SchemaVec2 }),
  v.check((s) => s.a.x !== s.b.x || s.a.y !== s.b.y, 'segment with coincident ends'),
);
const SchemaGuidaCircolare = v.object({
  tipo: v.literal('guida_circolare'),
  ...CAMPI_SUPERFICIE,
  centro: SchemaVec2,
  raggio: positivo,
  inizio: finito,
  fine: finito,
  interna: v.boolean(),
});

// --- Annotations (§6.6) ---

const colore = v.picklist(COLORI_ANNOTAZIONE);
const SchemaTesto = v.object({
  tipo: v.literal('testo'),
  id,
  posizione: SchemaVec2,
  testo: v.string(),
  dimensione: positivo,
});
const SchemaTratto = v.object({
  tipo: v.literal('tratto'),
  id,
  punti: v.pipe(v.array(SchemaVec2), v.minLength(1)),
  spessore: positivo,
  colore,
});
const SchemaFreccia = v.object({
  tipo: v.literal('freccia'),
  id,
  da: SchemaVec2,
  a: SchemaVec2,
  colore,
});

// --- Links and applied forces (§6.3, §6.4) ---

const SchemaAggancio = v.object({ corpo: v.nullable(id), punto: SchemaVec2 });
const SchemaMolla = v.object({
  tipo: v.literal('molla'),
  id,
  nome: v.string(),
  k: positivo,
  lunghezzaRiposo: nonNegativo,
  a: SchemaAggancio,
  b: SchemaAggancio,
});
const SchemaAstaRigida = v.object({
  tipo: v.literal('asta_rigida'),
  id,
  nome: v.string(),
  lunghezza: positivo,
  a: SchemaAggancio,
  b: SchemaAggancio,
});
const SchemaCarrucola = v.object({
  tipo: v.literal('carrucola'),
  id,
  nome: v.string(),
  centro: SchemaAggancio,
  raggio: positivo,
});
const SchemaFune = v.object({
  tipo: v.literal('fune'),
  id,
  nome: v.string(),
  a: SchemaAggancio,
  b: SchemaAggancio,
  percorso: v.array(v.object({ carrucola: id, antiorario: v.boolean() })),
  lunghezza: positivo,
});
const SchemaForza = v.object({
  tipo: v.literal('forza'),
  id,
  nome: v.string(),
  corpo: id,
  modulo: nonNegativo,
  angolo: finito,
  intervallo: v.exactOptional(
    v.pipe(
      v.object({ da: nonNegativo, a: v.nullable(nonNegativo) }),
      v.check((i) => i.a === null || i.a > i.da, 'empty time window'),
    ),
  ),
});

// --- Scene ---

export const SchemaOggetto = v.variant('tipo', [
  SchemaPunto,
  SchemaBlocco,
  SchemaDisco,
  SchemaAsta,
  SchemaPoligono,
  SchemaSuolo,
  SchemaPianoInclinato,
  SchemaParete,
  SchemaSegmento,
  SchemaGuidaCircolare,
  SchemaMolla,
  SchemaAstaRigida,
  SchemaCarrucola,
  SchemaFune,
  SchemaForza,
  SchemaTesto,
  SchemaTratto,
  SchemaFreccia,
]);

const restituzione = v.pipe(v.number(), v.minValue(0), v.maxValue(1));

const PROGRESSIVO = /^o(\d+)$/;

export const SchemaScena = v.pipe(
  v.object({
    oggetti: v.array(SchemaOggetto),
    parametri: v.object({
      scala: v.picklist(SCALE),
      g: nonNegativo,
      quotaZeroPotenziale: finito,
      assiPiano: v.picklist(['giu', 'su']),
      restituzione,
      mezzo: v.object({ tipo: v.picklist(TIPI_MEZZO), coefficiente: nonNegativo }),
    }),
    prossimoId: v.pipe(v.number(), v.integer(), v.minValue(1)),
    coppie: v.exactOptional(
      v.array(
        v.object({
          a: id,
          b: id,
          materiale: SchemaMateriale,
          restituzione: v.exactOptional(restituzione),
        }),
      ),
    ),
  }),
  v.check((s) => new Set(s.oggetti.map((o) => o.id)).size === s.oggetti.length, 'duplicate ids'),
  // links, forces and friction pairs refer to objects that exist
  v.check((s) => {
    const ids = new Set(s.oggetti.map((o) => o.id));
    return (
      s.oggetti.every((o) => riferimenti(o).every((r) => ids.has(r))) &&
      (s.coppie ?? []).every((c) => ids.has(c.a) && ids.has(c.b))
    );
  }, 'reference to a missing object'),
  // A progressive id at or above the counter would be handed out again to a new object
  v.check(
    (s) =>
      s.oggetti.every((o) => {
        const n = PROGRESSIVO.exec(o.id)?.[1];
        return n === undefined || Number(n) < s.prossimoId;
      }),
    'id counter behind the ids in use',
  ),
);

// --- Document ---

export const SchemaDocumento = v.object({
  formato: v.literal(FORMATO),
  versione: v.pipe(v.number(), v.integer(), v.minValue(1)),
  metadati: v.object({
    titolo: v.string(),
    autore: v.exactOptional(v.string()),
    creato: v.string(),
    modificato: v.string(),
  }),
  scena: SchemaScena,
  vista: v.object({ camera: v.object({ centro: SchemaVec2, larghezza: positivo }) }),
});

// --- Compile-time agreement between schema and types (fails `npm run check` if they diverge) ---

type Uguali<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const _vec: Uguali<v.InferOutput<typeof SchemaVec2>, Vec2> = true;
const _scena: Uguali<v.InferOutput<typeof SchemaScena>, Scena> = true;
const _documento: Uguali<v.InferOutput<typeof SchemaDocumento>, Documento> = true;
void [_vec, _scena, _documento];
