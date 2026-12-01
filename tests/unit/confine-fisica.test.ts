// Test 30: src/fisica/ does not import DOM, React or Math.random (SPEC §5.2, §18.2).
// The rule lives in eslint.config.js; here we check that it really fires, on code placed (virtually)
// inside src/fisica/, and that it stays quiet on legitimate code. A third check lints the real folder.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function errori(codice: string, file = 'src/fisica/solutore/prova.ts'): Promise<string[]> {
  const [risultato] = await eslint.lintText(codice, { filePath: file });
  return (risultato?.messages ?? []).filter((m) => m.severity === 2).map((m) => m.ruleId ?? m.message);
}

describe('test 30: confine di src/fisica/', () => {
  it.each([
    ['window', 'export const w = window.innerWidth;\n', 'no-restricted-globals'],
    ['document', 'export const c = document.createElement("canvas");\n', 'no-restricted-globals'],
    ['requestAnimationFrame', 'requestAnimationFrame(() => undefined);\n', 'no-restricted-globals'],
    ['Math.random', 'export const r = Math.random();\n', 'no-restricted-properties'],
    ['globalThis', 'export const g = globalThis.document;\n', 'no-restricted-properties'],
    ['react', 'import { useState } from "react";\nexport const u = useState;\n', 'no-restricted-imports'],
    [
      'react-dom',
      'import { createRoot } from "react-dom/client";\nexport const c = createRoot;\n',
      'no-restricted-imports',
    ],
    ['altre cartelle', 'import { t } from "../../i18n";\nexport const x = t;\n', 'no-restricted-imports'],
    ['risalita', 'import { x } from "../../../vite.config";\nexport const y = x;\n', 'no-restricted-imports'],
  ])('vieta %s', async (_nome, codice, regola) => {
    expect(await errori(codice)).toContain(regola);
  });

  it('permette il codice puro e gli import interni', async () => {
    const codice =
      'import { esattezzaPiuDebole } from "../esattezza";\nexport const e = esattezzaPiuDebole("esatta");\nexport const s = Math.sqrt(2);\n';
    expect(await errori(codice)).toEqual([]);
  });

  it('non vale fuori da src/fisica/', async () => {
    expect(await errori('export const w = window.innerWidth;\n', 'src/lavagna/prova.ts')).toEqual([]);
  });

  it('il codice vero di src/fisica/ rispetta il confine', async () => {
    const risultati = await eslint.lintFiles(['src/fisica/']);
    const messaggi = risultati.flatMap((r) =>
      r.messages.map((m) => `${r.filePath}: ${m.ruleId} ${m.message}`),
    );
    expect(messaggi).toEqual([]);
  });
});
