import type { Page } from '@playwright/test';

/** Collects console errors, uncaught exceptions and CSP violations of a page. */
export function raccogliErrori(page: Page): string[] {
  const errori: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errori.push(msg.text());
  });
  page.on('pageerror', (errore) => errori.push(errore.message));
  return errori;
}
