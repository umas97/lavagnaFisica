import { describe, expect, it } from 'vitest';
import { readGlobalHeaders } from '../../build/headers';

describe('public/_headers', () => {
  const headers = readGlobalHeaders('public/_headers');

  it('il Worker di prova non è indicizzato (SPEC §13.2)', () => {
    expect(headers['X-Robots-Tag']).toBe('noindex, nofollow');
  });

  it('CSP stretta e niente referrer', () => {
    const csp = headers['Content-Security-Policy'] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).toContain("connect-src 'self'");
    expect(headers['Referrer-Policy']).toBe('no-referrer');
  });

  it('legge solo il blocco globale', () => {
    expect(headers['Cache-Control']).toBeUndefined();
  });
});
