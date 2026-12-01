import { describe, expect, it } from 'vitest';
import { t } from '../../src/i18n';
import { it as testi } from '../../src/i18n/it';

describe('i18n', () => {
  it('restituisce la stringa della chiave', () => {
    expect(t('app.nome')).toBe('Lavagna di Fisica');
  });

  it('sostituisce i segnaposto e lascia quelli mancanti', () => {
    expect(t('impostazioni.versione', { version: '1.2.0', date: '2026-12-01' })).toBe(
      'Versione 1.2.0 del 2026-12-01',
    );
    expect(t('impostazioni.versione', { version: '1' })).toBe('Versione 1 del {date}');
  });

  it('nessuna stringa vuota', () => {
    for (const [chiave, testo] of Object.entries(testi)) expect(testo.trim(), chiave).not.toBe('');
  });
});
