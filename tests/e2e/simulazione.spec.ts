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
  await expect.poll(() => secondi(page), { timeout: 15_000 }).toBeGreaterThan(0.3);
  await page.getByRole('button', { name: 'Metti in pausa' }).click();
  const ferma = await secondi(page);
  await page.waitForTimeout(300);
  expect(await secondi(page)).toBe(ferma);

  // back in time with the slider, then forward again
  const cursore = page.getByLabel('Istante della simulazione');
  await cursore.fill(String(ferma / 2));
  await expect.poll(() => secondi(page)).toBeLessThan(ferma);
  // the clock shows 2 decimals: ask for an instant past the rounding, the last frame comes back
  await cursore.fill(String(ferma + 0.005));
  await expect.poll(() => secondi(page)).toBe(ferma);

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
  await expect.poll(() => secondi(page), { timeout: 15_000 }).toBeGreaterThan(0.1);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Riprendi la simulazione' })).toBeVisible();
  expect(errori).toEqual([]);
});

test('ricomincia da qui: la scena prende le posizioni di adesso, un passo da annullare', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await apriEsempio(page, 'Macchina di Atwood');
  await page.getByRole('button', { name: 'Avvia la simulazione' }).click();
  await expect.poll(() => secondi(page), { timeout: 15_000 }).toBeGreaterThan(0.2);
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

test('energia e grafico: il totale non cambia, il grafico si disegna, CSV', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await apriEsempio(page, 'Piano inclinato liscio');
  await page.getByRole('button', { name: 'Energia e grafici' }).click();
  const barre = page.getByTestId('barre-energia');
  const totale = barre.locator('div', { hasText: 'Totale' }).locator('dd');
  const prima = await totale.textContent();
  await page.getByRole('button', { name: 'Avvia la simulazione' }).click();
  await expect.poll(() => secondi(page), { timeout: 15_000 }).toBeGreaterThan(0.3);
  await page.getByRole('button', { name: 'Metti in pausa' }).click();
  // smooth plane: the energy only changes form
  await expect(totale).toHaveText(prima!);
  await expect(barre.locator('div', { hasText: /^K/ }).locator('dd')).not.toHaveText(/^0\s?J$/);

  await page.getByRole('tab', { name: 'Grafico' }).click();
  await expect(page.getByTestId('grafico').locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Togli v_A$/ })).toBeVisible();
  await page.getByLabel('Aggiungi una grandezza…').selectOption({ label: 'a_A' });
  await expect(page.getByRole('button', { name: /^Togli a_A$/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Scarica CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/^Piano[ _]inclinato[ _]liscio\.csv$/);
  expect(errori).toEqual([]);
});

test('parametri della scena: g dalla Luna, restituzione fuori intervallo rifiutata, annullabile', async ({
  page,
}) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Parametri della scena' }).click();
  const finestra = page.getByRole('dialog', { name: 'Parametri della scena' });
  const g = finestra.getByLabel('Gravità g');
  await expect(g).toHaveValue(/^9,81\s/);
  await finestra.getByRole('button', { name: 'Luna' }).click();
  await expect(g).toHaveValue(/^1,62\s/);
  await expect(finestra.getByRole('button', { name: 'Luna' })).toHaveAttribute('aria-pressed', 'true');

  const e = finestra.getByLabel('Coefficiente di restituzione e');
  await e.fill('1,5');
  await e.press('Enter');
  await expect(finestra.getByText('Deve essere tra 0 e 1.')).toBeVisible();

  await finestra.getByRole('button', { name: 'Chiudi' }).click();
  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Parametri della scena' }).click();
  await expect(g).toHaveValue(/^9,81\s/);
  expect(errori).toEqual([]);
});
