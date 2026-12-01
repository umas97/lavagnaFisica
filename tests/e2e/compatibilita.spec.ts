// SPEC §3.2: below the supported versions the page shows a clear notice, never a blank page.
import { expect, test } from '@playwright/test';

test("un browser senza CompressionStream vede l'avviso, non una pagina bianca", async ({ page }) => {
  await page.addInitScript(() => {
    // @ts-expect-error simulating an old browser
    delete window.CompressionStream;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Questo browser è troppo vecchio' })).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#app')).toBeEmpty();
});
