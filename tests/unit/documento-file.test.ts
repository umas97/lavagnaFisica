// Test 31 (file round trip, migrations) and test 33 (invalid and future files) — SPEC §18.3.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { leggiDocumento, nuovoDocumento, serializza } from '../../src/documento/file';
import {
  migra,
  MigrazioneMancante,
  VERSIONE_CORRENTE,
  type Migrazione,
} from '../../src/documento/migrazioni';
import type { Documento } from '../../src/documento/tipi';
import { risolvi } from '../../src/fisica/risolvi';
import { documentoCon, scenaCompleta } from './scene-di-prova';

function grezzo(): Record<string, unknown> {
  return JSON.parse(serializza(documentoCon(scenaCompleta()))) as Record<string, unknown>;
}

describe('test 31 — andata e ritorno file → scena → file', () => {
  test('nessuna perdita, con un oggetto di ogni tipo', () => {
    const documento = documentoCon(scenaCompleta());
    const testo = serializza(documento);
    const esito = leggiDocumento(testo);
    expect(esito).toEqual({ ok: true, documento, solaLettura: false });
    if (esito.ok) expect(serializza(esito.documento)).toBe(testo);
  });

  test('un documento nuovo è valido e ha la versione corrente', () => {
    const documento = nuovoDocumento('Vuota', new Date('2026-12-01T08:00:00Z'));
    expect(documento.versione).toBe(VERSIONE_CORRENTE);
    expect(documento.metadati.creato).toBe('2026-12-01T08:00:00.000Z');
    expect(leggiDocumento(serializza(documento)).ok).toBe(true);
  });

  test("l'autore facoltativo resta, e le chiavi sconosciute si scartano", () => {
    const g = grezzo();
    (g.metadati as Record<string, unknown>).autore = 'Prof.';
    g.chiaveSconosciuta = 1;
    const esito = leggiDocumento(JSON.stringify(g));
    expect(esito.ok && esito.documento.metadati.autore).toBe('Prof.');
    expect(esito.ok && 'chiaveSconosciuta' in esito.documento).toBe(false);
  });
});

describe('test 31 — migrazioni', () => {
  // A fake history: version 1 called the objects "elementi", version 2 lacked the potential zero.
  const migrazioni: Migrazione[] = [
    {
      da: 1,
      migra: ({ scena, ...resto }) => {
        const { elementi, ...altro } = scena as Record<string, unknown>;
        return { ...resto, scena: { ...altro, oggetti: elementi } };
      },
    },
    {
      da: 2,
      migra: (doc) => {
        const scena = doc.scena as Record<string, unknown>;
        const parametri = scena.parametri as Record<string, unknown>;
        return { ...doc, scena: { ...scena, parametri: { ...parametri, quotaZeroPotenziale: 0 } } };
      },
    },
  ];

  function versione1(): Record<string, unknown> {
    const g = grezzo();
    const { oggetti, parametri, ...scena } = g.scena as Record<string, unknown>;
    const { quotaZeroPotenziale: _, ...vecchiParametri } = parametri as Record<string, unknown>;
    return { ...g, versione: 1, scena: { ...scena, elementi: oggetti, parametri: vecchiParametri } };
  }

  test('da ogni versione precedente si arriva alla corrente', () => {
    const atteso = documentoCon(scenaCompleta()).scena.oggetti;
    for (const partenza of [1, 2]) {
      const vecchio = partenza === 1 ? versione1() : migra(versione1(), 1, migrazioni, 2);
      const esito = leggiDocumento(JSON.stringify(vecchio), { migrazioni, versioneCorrente: 3 });
      expect(esito.ok).toBe(true);
      if (!esito.ok) continue;
      expect(esito.documento.versione).toBe(3);
      expect(esito.documento.scena.oggetti).toEqual(atteso);
      expect(esito.documento.scena.parametri.quotaZeroPotenziale).toBe(0);
      expect(esito.solaLettura).toBe(false);
    }
  });

  test('una migrazione mancante è un errore, non un crash', () => {
    expect(() => migra({}, 1, [], 2)).toThrow(MigrazioneMancante);
    const esito = leggiDocumento(JSON.stringify(versione1()), { migrazioni: [], versioneCorrente: 2 });
    expect(esito.ok).toBe(false);
    if (!esito.ok) expect(esito.errore.codice).toBe('migrazione');
  });
});

describe('test 33 — file non validi o futuri', () => {
  test('JSON rotto', () => {
    const esito = leggiDocumento('{"formato": ');
    expect(!esito.ok && esito.errore.codice).toBe('json');
  });

  test('non è una lavagna', () => {
    for (const testo of ['null', '[]', '42', '"ciao"', '{}', '{"formato":"altro","versione":1}']) {
      const esito = leggiDocumento(testo);
      expect(!esito.ok && esito.errore.codice, testo).toBe('formato');
    }
  });

  test('versione non valida', () => {
    for (const versione of [0, -1, 1.5, '1', null]) {
      const esito = leggiDocumento(JSON.stringify({ ...grezzo(), versione }));
      expect(!esito.ok && esito.errore.codice, String(versione)).toBe('versione');
    }
  });

  test("l'errore di schema dice dove", () => {
    const g = grezzo();
    const scena = g.scena as { oggetti: Record<string, unknown>[] };
    scena.oggetti[3]!.massa = -2;
    const esito = leggiDocumento(JSON.stringify(g));
    expect(esito.ok).toBe(false);
    if (!esito.ok)
      expect(esito.errore).toMatchObject({ codice: 'schema', percorso: 'scena.oggetti[3].massa' });
  });

  test.each([
    ['tipo sconosciuto', (o: Record<string, unknown>) => (o.tipo = 'astronave')],
    ['numero non finito (stringa)', (o: Record<string, unknown>) => (o.massa = 'NaN')],
    ['numero enorme', (o: Record<string, unknown>) => (o.massa = Number.POSITIVE_INFINITY)],
    ['posizione mancante', (o: Record<string, unknown>) => delete o.posizione],
    ['distribuzione inventata', (o: Record<string, unknown>) => (o.distribuzione = 'cubo')],
  ])('oggetto rifiutato: %s', (_, guasta) => {
    const g = grezzo();
    const scena = g.scena as { oggetti: Record<string, unknown>[] };
    guasta(scena.oggetti[2]!);
    // Infinity: JSON.stringify writes null, which must be refused too
    const esito = leggiDocumento(JSON.stringify(g));
    expect(esito.ok).toBe(false);
    if (!esito.ok) expect(esito.errore.codice).toBe('schema');
  });

  test('id duplicati e contatore indietro', () => {
    const dup = grezzo();
    const oggetti = (dup.scena as { oggetti: { id: string }[] }).oggetti;
    oggetti[1]!.id = oggetti[0]!.id;
    expect(leggiDocumento(JSON.stringify(dup)).ok).toBe(false);

    const indietro = grezzo();
    (indietro.scena as Record<string, unknown>).prossimoId = 5;
    expect(leggiDocumento(JSON.stringify(indietro)).ok).toBe(false);
  });

  test('angolo del piano fuori da (0°, 90°)', () => {
    for (const angolo of [0, Math.PI / 2, -0.1]) {
      const g = grezzo();
      const piano = (g.scena as { oggetti: Record<string, unknown>[] }).oggetti[6]!;
      piano.angolo = angolo;
      expect(leggiDocumento(JSON.stringify(g)).ok, String(angolo)).toBe(false);
    }
  });

  test('una versione futura leggibile si apre in sola lettura', () => {
    const g = { ...grezzo(), versione: VERSIONE_CORRENTE + 1, novita: { qualcosa: true } };
    const esito = leggiDocumento(JSON.stringify(g));
    expect(esito.ok && esito.solaLettura).toBe(true);
  });

  test('una versione futura illeggibile si rifiuta con il suo codice', () => {
    const g = { ...grezzo(), versione: VERSIONE_CORRENTE + 1, scena: { cose: [] } };
    const esito = leggiDocumento(JSON.stringify(g));
    expect(!esito.ok && esito.errore.codice).toBe('futuro_non_leggibile');
  });

  test('non lancia mai eccezioni, qualunque cosa riceva', () => {
    const base = JSON.stringify(grezzo());
    // Deterministic pseudo-random corruption of the text (no Math.random: repeatable failures)
    let seme = 12345;
    const casuale = () => (seme = (seme * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    const casi = [
      '',
      ' ',
      'true',
      '{"formato":"lavagna-fisica"}',
      '{"formato":"lavagna-fisica","versione":1}',
    ];
    for (let i = 0; i < 300; i++) {
      const pos = Math.floor(casuale() * base.length);
      const lunghezza = Math.floor(casuale() * 20);
      casi.push(base.slice(0, pos) + base.slice(pos + lunghezza));
      casi.push(base.slice(0, pos) + '[]' + base.slice(pos));
    }
    for (const testo of casi) {
      expect(() => leggiDocumento(testo)).not.toThrow();
    }
  });
});

describe('test 31 — file della versione 1 (prima della decisione 38)', () => {
  const leggi = (nome: string) => {
    const testo = readFileSync(resolve(__dirname, '../fixtures', nome), 'utf8');
    const esito = leggiDocumento(testo);
    if (!esito.ok) throw new Error(JSON.stringify(esito.errore));
    return esito;
  };
  const piano = (d: Documento) => d.scena.oggetti.find((o) => o.tipo === 'piano_inclinato')!;

  test('il piano fisso perde la massa, gli assi restano verso il basso', () => {
    const esito = leggi('v1-piano-fisso.lavagna');
    expect(esito.documento.versione).toBe(VERSIONE_CORRENTE);
    expect(esito.solaLettura).toBe(false);
    const p = piano(esito.documento);
    expect(p).toMatchObject({ cuneo: null });
    expect('massa' in p || 'mobile' in p).toBe(false);
    expect(esito.documento.scena.parametri.assiPiano).toBe('giu');
  });

  test('il cuneo mobile tiene la massa e prende la prima lettera libera', () => {
    const esito = leggi('v1-cuneo-mobile.lavagna');
    // the block on it is A
    expect(piano(esito.documento)).toMatchObject({ cuneo: { massa: 5, lettera: 'B' } });
    expect(risolvi(esito.documento.scena).valida).toBe(true);
  });

  test('la lettera del cuneo evita i nomi dei corpi già usati', () => {
    const g = JSON.parse(readFileSync(resolve(__dirname, '../fixtures/v1-cuneo-mobile.lavagna'), 'utf8')) as {
      scena: { oggetti: Record<string, unknown>[] };
    };
    const corpo = g.scena.oggetti.find((o) => o.tipo === 'blocco')!;
    const altro = { ...corpo, id: 'o99', nome: 'B' };
    g.scena.oggetti.push(altro);
    (g.scena as Record<string, unknown>).prossimoId = 100;
    const esito = leggiDocumento(JSON.stringify(g));
    expect(esito.ok && piano(esito.documento)).toMatchObject({ cuneo: { lettera: 'C' } });
  });

  test('un cuneo senza lettera si rifiuta', () => {
    const g = grezzo();
    const p = (g.scena as { oggetti: Record<string, unknown>[] }).oggetti.find(
      (o) => o.tipo === 'piano_inclinato',
    )!;
    p.cuneo = { massa: 5, lettera: '' };
    const esito = leggiDocumento(JSON.stringify(g));
    expect(!esito.ok && esito.errore.codice).toBe('schema');
  });
});

describe('vista iniziale (decisione 37)', () => {
  test('10 m sul PC, 4 m sul telefono, 10 m fuori dal browser', () => {
    const ora = new Date('2026-12-01T08:00:00Z');
    expect(nuovoDocumento('', ora, 1920).vista.camera.larghezza).toBe(10);
    expect(nuovoDocumento('', ora, 600).vista.camera.larghezza).toBe(10);
    expect(nuovoDocumento('', ora, 390).vista.camera.larghezza).toBe(4);
    expect(nuovoDocumento('', ora).vista.camera.larghezza).toBe(10);
  });
});

describe('test 31 — file della versione 2 (prima della Fase 3)', () => {
  test('la scena prende la restituzione elastica e nessun mezzo; le forze agiscono sempre', () => {
    const testo = readFileSync(resolve(__dirname, '../fixtures/v2-atwood.lavagna'), 'utf8');
    const esito = leggiDocumento(testo);
    if (!esito.ok) throw new Error(JSON.stringify(esito.errore));
    expect(esito.documento.versione).toBe(VERSIONE_CORRENTE);
    expect(esito.solaLettura).toBe(false);
    expect(esito.documento.scena.parametri).toMatchObject({
      restituzione: 1,
      mezzo: { tipo: 'nessuno', coefficiente: 0 },
    });
    expect(risolvi(esito.documento.scena).valida).toBe(true);
  });

  test('una forza a gradini con la finestra vuota si rifiuta', () => {
    const g = grezzo();
    const oggetti = (g.scena as { oggetti: Record<string, unknown>[] }).oggetti;
    const forza = oggetti.find((o) => o.tipo === 'forza');
    if (!forza) return;
    forza.intervallo = { da: 2, a: 1 };
    expect(leggiDocumento(JSON.stringify(g)).ok).toBe(false);
  });
});
