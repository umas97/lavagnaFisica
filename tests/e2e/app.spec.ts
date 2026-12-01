// Phase 0 shell: the app starts under the production CSP, without errors, and the theme works.
import { expect, test } from '@playwright/test';
import { raccogliErrori } from './aiuti';

test('si apre senza errori in console, sotto la CSP di produzione', async ({ page }) => {
  const errori = raccogliErrori(page);
  const risposta = await page.goto('/');
  expect(risposta?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.getByRole('heading', { name: 'Lavagna di Fisica' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Lavagna vuota.' })).toBeVisible();
  await expect(page.locator('#avviso-browser')).toBeHidden();
  expect(errori).toEqual([]);
});

test('il canvas non lascia zoomare la pagina e segue la densità dello schermo', async ({ page }) => {
  await page.goto('/');
  const canvas = page.getByRole('img', { name: 'Lavagna vuota.' });
  await expect(canvas).toHaveCSS('touch-action', 'none');
  const { larghezza, pixel, dpr } = await canvas.evaluate((el: HTMLCanvasElement) => ({
    larghezza: el.getBoundingClientRect().width,
    pixel: el.width,
    dpr: window.devicePixelRatio,
  }));
  expect(pixel).toBe(Math.round(larghezza * dpr));
});

test('il tema scelto nelle impostazioni si applica e resta dopo il ricaricamento', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Impostazioni' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByTestId('versione')).toContainText(/Versione \d+\.\d+\.\d+ del \d{4}-\d{2}-\d{2}/);

  await dialogo.getByLabel('Scuro').check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const fondoScuro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await dialogo.getByRole('button', { name: 'Chiudi' }).click();
  await expect(dialogo).toBeHidden();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(fondoScuro);

  await page.getByRole('button', { name: 'Impostazioni' }).click();
  await page.getByLabel('Automatico (come il sistema)').check();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('il tema automatico segue il sistema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const scuro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  const chiaro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(scuro).toBe('rgb(15, 19, 24)');
  expect(chiaro).toBe('rgb(238, 241, 245)');
});

test('i font del sito arrivano dal bundle', async ({ page }) => {
  await page.goto('/');
  const caricati = await page.evaluate(async () => {
    // load() resolves with the faces actually loaded: empty if the font is missing or blocked
    const carica = async (font: string) => (await document.fonts.load(font)).length > 0;
    return {
      testo: (await carica('16px "Instrument Sans"')) && (await carica('600 16px "Instrument Sans"')),
      mono: await carica('16px "IBM Plex Mono"'),
    };
  });
  expect(caricati).toEqual({ testo: true, mono: true });
});
