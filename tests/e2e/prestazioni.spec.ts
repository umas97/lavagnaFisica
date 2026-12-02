// Phase 1 acceptance (SPEC §19): 60 fps while panning with 200 objects. Chromium only, on the
// development machine; the numbers go to STATO.md (SPEC §17, §21.4).
import { expect, test } from '@playwright/test';
import { nuovoDocumento } from '../../src/documento/file';
import type { Oggetto } from '../../src/fisica/modello/scena';
import { trasla } from '../../src/lavagna/forme';
import { scenaDiVentiOggetti } from '../unit/scene-di-prova';
import { frammento, lavagna } from './strumenti-lavagna';

function duecentoOggetti(): Oggetto[] {
  const base = scenaDiVentiOggetti().oggetti;
  const oggetti: Oggetto[] = [];
  for (let k = 0; k < 10; k++) {
    for (const o of base) {
      const copia = structuredClone(o);
      copia.id = `o${oggetti.length + 1}`;
      trasla(copia, { x: 0, y: k * 6 });
      oggetti.push(copia);
    }
  }
  return oggetti;
}

async function misuraPan(
  page: import('@playwright/test').Page,
  forze: boolean,
): Promise<{ fps: number; disegnoMediana: number; disegnoP99: number }> {
  const oggetti = duecentoOggetti();
  expect(oggetti).toHaveLength(200);
  const documento = {
    ...nuovoDocumento('Duecento oggetti', new Date()),
    scena: {
      oggetti,
      parametri: {
        scala: 'laboratorio' as const,
        g: 9.81,
        quotaZeroPotenziale: 0,
        assiPiano: 'giu' as const,
        restituzione: 1,
        mezzo: { tipo: 'nessuno' as const, coefficiente: 0 },
      },
      prossimoId: 201,
    },
    vista: { camera: { centro: { x: 0, y: 28 }, larghezza: 110 } },
  };
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/${await frammento(documento)}`);
  await expect(page.getByLabel('Nome della lavagna')).toHaveValue('Duecento oggetti');
  if (!forze) {
    await page.getByRole('button', { name: 'Mostra le forze' }).click();
    await page.getByRole('button', { name: 'Mostra le accelerazioni' }).click();
  }
  // one touch pointer moves every animation frame for 2 s, like a finger panning the board
  const misura = await lavagna(page).evaluate(async (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const evento = (tipo: string, x: number) =>
      el.dispatchEvent(
        new PointerEvent(tipo, {
          pointerId: 7,
          pointerType: 'touch',
          isPrimary: true,
          clientX: x,
          clientY: r.top + 300,
          button: 0,
          buttons: 1,
          bubbles: true,
        }),
      );
    evento('pointerdown', r.left + 600);
    const intervalli: number[] = [];
    const disegni: number[] = [];
    let prima = performance.now();
    const inizio = prima;
    let i = 0;
    await new Promise<void>((fine) => {
      const passo = (ora: number) => {
        intervalli.push(ora - prima);
        disegni.push(Number(el.dataset.frameMs));
        prima = ora;
        evento('pointermove', r.left + 600 + 400 * Math.sin(i++ / 20));
        if (ora - inizio < 2000) requestAnimationFrame(passo);
        else fine();
      };
      requestAnimationFrame(passo);
    });
    evento('pointerup', r.left + 600);
    const ordina = (a: number[]) => [...a].sort((x, y) => x - y);
    const mediana = (a: number[]) => ordina(a)[Math.floor(a.length / 2)] ?? 0;
    const p99 = (a: number[]) => ordina(a)[Math.floor(a.length * 0.99)] ?? 0;
    const validi = intervalli.slice(2);
    return {
      fps: 1000 / (validi.reduce((s, x) => s + x, 0) / validi.length),
      disegnoMediana: mediana(disegni.slice(2)),
      disegnoP99: p99(disegni.slice(2)),
      fotogrammi: validi.length,
    };
  });
  return misura;
}

test('Fase 1: pan con 200 oggetti tutti in vista, frecce spente: almeno 55 fps', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'misura sul browser di riferimento');
  const misura = await misuraPan(page, false);
  console.log(`MISURA pan 200 oggetti senza frecce 1920×1080: ${JSON.stringify(misura)}`);
  expect(misura.fps).toBeGreaterThanOrEqual(55);
  expect(misura.disegnoP99).toBeLessThan(16);
});

test('§17 sandbox: pan con 200 oggetti e tutte le forze in vista: almeno 30 fps', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'misura sul browser di riferimento');
  const misura = await misuraPan(page, true);
  console.log(`MISURA pan 200 oggetti con le forze 1920×1080: ${JSON.stringify(misura)}`);
  expect(misura.fps).toBeGreaterThanOrEqual(30);
  expect(misura.disegnoP99).toBeLessThan(33);
});
