// Test 41 (Phase 0: on the empty page): after the first visit the app opens without network.
import { expect, test } from '@playwright/test';
import { raccogliErrori } from './aiuti';

test.use({ serviceWorkers: 'allow' });

test('test 41: dopo la prima visita si apre offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Lavagna di Fisica' })).toBeVisible();
  // The precache is complete when the service worker is active
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect(page.getByText('La lavagna ora funziona anche senza rete.')).toBeVisible();

  await context.setOffline(true);
  const errori = raccogliErrori(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Lavagna di Fisica' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Lavagna vuota.' })).toBeVisible();
  expect(errori).toEqual([]);
});

test("il manifest rende l'app installabile", async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ name: 'Lavagna di Fisica', short_name: 'Lavagna', display: 'standalone' });
  const dimensioni = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(dimensioni).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  for (const icona of manifest.icons) expect((await request.get(`/${icona.src}`)).ok()).toBe(true);
});
