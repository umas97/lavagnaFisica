// Phase 3 acceptance (SPEC §17, §19): 20 bodies simulated and drawn at 60 fps, at least 30 fps with
// the CPU slowed down four times, memory stable once the recording is full. Chromium only, on the
// development machine; the numbers go to STATO.md.
import { expect, test, type Page } from '@playwright/test';
import { nuovoDocumento } from '../../src/documento/file';
import type { Documento } from '../../src/documento/tipi';
import { ventiDischi as scenaVentiDischi } from '../bench/venti-dischi';
import { frammento, lavagna } from './strumenti-lavagna';

// The development PC draws with its GPU; headless Chromium rasterises the canvas in software
// unless asked, and the compositor's commit of a full-screen canvas then dominates every frame.
test.use({
  launchOptions: {
    args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-gl=angle', '--use-angle=gl'],
  },
});

/** The §17 scene (tests/bench/venti-dischi.ts) as a board. */
function ventiDischi(): Documento {
  return {
    ...nuovoDocumento('Venti dischi', new Date()),
    scena: scenaVentiDischi(),
    vista: { camera: { centro: { x: 0, y: 2 }, larghezza: 8 } },
  };
}

/** Frame rate and simulated time per real second over `ms` of a running simulation. */
async function misuraSimulazione(page: Page, ms: number) {
  const tempo = async () =>
    Number(
      (await page.getByTestId('tempo-simulazione').textContent())!.replace(',', '.').replace(/\s*s$/, ''),
    );
  const t0 = await tempo();
  const r = await lavagna(page).evaluate(async (el: HTMLElement, durata: number) => {
    const intervalli: number[] = [];
    const disegni: number[] = [];
    let prima = performance.now();
    const inizio = prima;
    await new Promise<void>((fine) => {
      const passo = (ora: number) => {
        intervalli.push(ora - prima);
        disegni.push(Number(el.dataset.frameMs));
        prima = ora;
        if (ora - inizio < durata) requestAnimationFrame(passo);
        else fine();
      };
      requestAnimationFrame(passo);
    });
    const ordina = (a: number[]) => [...a].sort((x, y) => x - y);
    const validi = intervalli.slice(2);
    return {
      fps: 1000 / (validi.reduce((s, x) => s + x, 0) / validi.length),
      intervalloP99: ordina(validi)[Math.floor(validi.length * 0.99)] ?? 0,
      disegnoMediana: ordina(disegni)[Math.floor(disegni.length / 2)] ?? 0,
      reale: (performance.now() - inizio) / 1000,
    };
  }, ms);
  const t1 = await tempo();
  return { ...r, tempoSimulatoPerSecondo: (t1 - t0) / r.reale };
}

async function avviaVentiDischi(page: Page) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/${await frammento(ventiDischi())}`);
  await expect(page.getByLabel('Nome della lavagna')).toHaveValue('Venti dischi');
  await page.getByRole('button', { name: 'Avvia la simulazione' }).click();
}

test('§17 simulazione + disegno, 20 corpi: 60 fps; ≥ 30 fps con la CPU rallentata ×4', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'misura sul browser di riferimento');
  test.setTimeout(60_000);
  await avviaVentiDischi(page);
  // the first second: the code warms up, and the discs still hit each other most often
  await page.waitForTimeout(1000);
  const normale = await misuraSimulazione(page, 5000);
  console.log(`MISURA simulazione 20 dischi 1920×1080: ${JSON.stringify(normale)}`);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const lenta = await misuraSimulazione(page, 5000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`MISURA simulazione 20 dischi, CPU ×4: ${JSON.stringify(lenta)}`);
  expect(normale.fps).toBeGreaterThanOrEqual(55);
  expect(normale.tempoSimulatoPerSecondo).toBeGreaterThan(0.95);
  expect(lenta.fps).toBeGreaterThanOrEqual(30);
});

test('§17 memoria: stabile oltre il riempimento della cronologia (7200 fotogrammi)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'misura sul browser di riferimento');
  test.setTimeout(240_000);
  await avviaVentiDischi(page);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6;
  };
  // 7200 frames at 60 Hz fill the recording in 120 s; then it only overwrites
  await page.waitForTimeout(125_000);
  const pieno = await heap();
  await page.waitForTimeout(60_000);
  const dopo = await heap();
  console.log(`MISURA memoria 20 dischi: ${JSON.stringify({ pienoMB: pieno, dopo60sMB: dopo })}`);
  expect(dopo - pieno).toBeLessThan(2);
});
