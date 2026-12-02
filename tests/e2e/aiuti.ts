import type { Page } from '@playwright/test';

/**
 * WebKit, under load, reports this when the board fits itself to a layout change of the same
 * frame (the graph's panel growing): the remaining notification is delivered on the next frame.
 * The standard makes it a notice, not an exception, and nothing on screen is wrong.
 */
const avvisoResize = (testo: string) =>
  testo === 'ResizeObserver loop completed with undelivered notifications.';

/** Collects console errors, uncaught exceptions and CSP violations of a page. */
export function raccogliErrori(page: Page): string[] {
  const errori: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !avvisoResize(msg.text())) errori.push(msg.text());
  });
  page.on('pageerror', (errore) => {
    if (!avvisoResize(errore.message)) errori.push(errore.message);
  });
  return errori;
}

/** Opens the settings from the menu of the top bar. */
export async function apriImpostazioni(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Impostazioni' }).click();
}
