// Test 32 — share links (SPEC §12.4, §18.3).
import { describe, expect, test } from 'vitest';
import {
  codificaLink,
  datiDalFrammento,
  decodificaLink,
  frammentoPerLink,
  LINK_LUNGO,
} from '../../src/documento/link';
import { documentoCon, scenaCompleta, scenaDiVentiOggetti } from './scene-di-prova';

const ORA = new Date('2026-12-02T09:30:00.000Z');

describe('test 32 — link', () => {
  test('andata e ritorno senza perdite (date sostituite da quella di apertura)', async () => {
    const documento = documentoCon(scenaCompleta());
    const dati = await codificaLink(documento);
    expect(dati).toMatch(/^[A-Za-z0-9_-]+$/);
    const esito = await decodificaLink(dati, ORA);
    expect(esito.ok).toBe(true);
    if (!esito.ok) return;
    expect(esito.solaLettura).toBe(false);
    expect(esito.documento).toEqual({
      ...documento,
      metadati: { ...documento.metadati, creato: ORA.toISOString(), modificato: ORA.toISOString() },
    });
  });

  test('una scena di 20 oggetti sta sotto i 2000 caratteri', async () => {
    const scena = scenaDiVentiOggetti();
    expect(scena.oggetti).toHaveLength(20);
    const documento = documentoCon(scena, 'Piano inclinato con attrito');
    const link = `https://lavagna-fisica.example.workers.dev/${frammentoPerLink(await codificaLink(documento))}`;
    console.log(`test 32: link di una scena di 20 oggetti = ${link.length} caratteri`);
    expect(link.length).toBeLessThan(2000);
    expect(link.length).toBeLessThan(LINK_LUNGO);
  });

  test('frammento: lettura e scrittura', () => {
    expect(frammentoPerLink('abc_-')).toBe('#s=abc_-');
    expect(datiDalFrammento('#s=abc_-')).toBe('abc_-');
    expect(datiDalFrammento('s=abc')).toBe('abc');
    expect(datiDalFrammento('#x=1&s=abc')).toBe('abc');
    expect(datiDalFrammento('#s=')).toBeNull();
    expect(datiDalFrammento('')).toBeNull();
    expect(datiDalFrammento('#altro')).toBeNull();
  });

  test.each([
    ['caratteri non base64url', 'abc+/=='],
    ['lunghezza impossibile', 'abcde'],
    ['non è deflate', 'AAAAAAAAAAAA'],
    ['vuoto', ''],
  ])('link guasto (%s): errore «link», nessun crash', async (_, dati) => {
    const esito = await decodificaLink(dati);
    expect(!esito.ok && esito.errore.codice).toBe('link');
  });

  test('link troncato', async () => {
    const dati = await codificaLink(documentoCon(scenaCompleta()));
    const esito = await decodificaLink(dati.slice(0, Math.floor(dati.length / 2)));
    expect(esito.ok).toBe(false);
  });

  test('un link valido ma con una scena non valida dà un errore di schema', async () => {
    const documento = documentoCon(scenaCompleta());
    const guasto = { ...documento, scena: { ...documento.scena, prossimoId: 0 } };
    const esito = await decodificaLink(await codificaLink(guasto));
    expect(!esito.ok && esito.errore.codice).toBe('schema');
  });
});
