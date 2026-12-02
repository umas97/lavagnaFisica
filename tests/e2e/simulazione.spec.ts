// Phase 3 end-to-end: the simulation on the board (SPEC §18.4 test 39).
import { expect, test, type Page } from '@playwright/test';
import { raccogliErrori } from './aiuti';

async function apriEsempio(page: Page, titolo: string) {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Esempi' }).click();
  await page
    .getByRole('dialog', { name: 'Esempi' })
    .getByRole('button', { name: titolo, exact: true })
    .click();
  await expect(page.getByLabel('Nome della lavagna')).toHaveValue(titolo);
}

const secondi = async (page: Page) =>
  Number((await page.getByTestId('tempo-simulazione').textContent())!.replace(',', '.').replace(/\s*s$/, ''));

test('test 39: avvia, pausa, ricomincia; cursore del tempo indietro e avanti', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await apriEsempio(page, 'Macchina di Atwood');
  const tempo = page.getByTestId('tempo-simulazione');
  await expect(tempo).toHaveText('0,00 s');

  await page.getByRole('button', { name: 'Avvia la simulazione' }).click();
  await expect.poll(() => secondi(page)).toBeGreaterThan(0.3);
  await page.getByRole('button', { name: 'Metti in pausa' }).click();
  const ferma = await secondi(page);
  await page.waitForTimeout(300);
  expect(await secondi(page)).toBe(ferma);

  // back in time with the slider, then forward again
  const cursore = page.getByLabel('Istante della simulazione');
  await cursore.fill(String(ferma / 2));
  await expect.poll(() => secondi(page)).toBeLessThan(ferma);
  await cursore.fill(String(ferma));
  await expect.poll(() => secondi(page)).toBeCloseTo(ferma, 1);

  // an edit while paused asks what to do; «Continua a guardare» changes nothing
  await page.getByTestId('lavagna').click({ position: { x: 20, y: 20 } });
  await page.keyboard.press('Control+z');
  const domanda = page.getByRole('dialog', { name: 'Modificare la scena?' });
  await expect(domanda).toBeVisible();
  await domanda.getByRole('button', { name: 'Continua a guardare' }).click();
  await expect(domanda).toBeHidden();
  expect(await secondi(page)).toBeCloseTo(ferma, 1);

  // restart: back to the scene as built
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  await expect(tempo).toHaveText('0,00 s');
  await expect(page.getByRole('button', { name: 'Avvia la simulazione' })).toBeVisible();

  // Space starts and pauses
  await page.getByTestId('lavagna').click({ position: { x: 20, y: 20 } });
  await page.keyboard.press('Space');
  await expect.poll(() => secondi(page)).toBeGreaterThan(0.1);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Riprendi la simulazione' })).toBeVisible();
  expect(errori).toEqual([]);
});

test('ricomincia da qui: la scena prende le posizioni di adesso, un passo da annullare', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await apriEsempio(page, 'Macchina di Atwood');
  await page.getByRole('button', { name: 'Avvia la simulazione' }).click();
  await expect.poll(() => secondi(page)).toBeGreaterThan(0.2);
  await page.getByRole('button', { name: 'Metti in pausa' }).click();
  await page.keyboard.press('Control+z');
  await page
    .getByRole('dialog', { name: 'Modificare la scena?' })
    .getByRole('button', { name: 'Ricomincia da qui' })
    .click();
  await expect(page.getByTestId('tempo-simulazione')).toHaveText('0,00 s');
  // the new start can be undone like any edit
  await expect(page.getByRole('button', { name: 'Annulla' })).toBeEnabled();
  expect(errori).toEqual([]);
});
