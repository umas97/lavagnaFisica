// The dark tokens are written twice in token.css (system preference and forced dark theme):
// the two blocks must stay identical, and every light token must have a dark counterpart where needed.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/ui/stili/token.css', 'utf8');

function blocco(selettore: string): Map<string, string> {
  const inizio = css.indexOf(selettore);
  expect(inizio, selettore).toBeGreaterThanOrEqual(0);
  const apertura = css.indexOf('{', inizio);
  const chiusura = css.indexOf('}', apertura);
  const token = new Map<string, string>();
  for (const [, nome, valore] of css.slice(apertura + 1, chiusura).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    token.set(nome!, valore!.trim());
  }
  return token;
}

describe('token dei temi', () => {
  const scuroSistema = blocco(":root:not([data-theme='light'])");
  const scuroForzato = blocco(":root[data-theme='dark']");
  const chiaro = blocco(':root {');

  it('i due blocchi del tema scuro coincidono', () => {
    expect([...scuroForzato]).toEqual([...scuroSistema]);
  });

  it('ogni colore del tema chiaro ha la sua versione scura', () => {
    // Tokens defined as var(...) follow the dark value of what they point to
    const colori = [...chiaro.entries()]
      .filter(([n, v]) => /^--(color|lavagna|forza|grandezza)-/.test(n) && !v.startsWith('var('))
      .map(([n]) => n);
    expect(colori.length).toBeGreaterThan(20);
    for (const nome of colori) expect(scuroSistema.has(nome), nome).toBe(true);
  });

  it('ci sono tutti i colori delle forze del §8.2', () => {
    for (const forza of [
      'peso',
      'normale',
      'tensione',
      'attrito',
      'elastica',
      'applicata',
      'gravitazionale',
      'elettrica',
      'magnetica',
      'reazione',
      'risultante',
    ]) {
      expect(chiaro.has(`--forza-${forza}`), forza).toBe(true);
    }
  });
});
