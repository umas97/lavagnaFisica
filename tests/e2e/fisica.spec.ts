// Phase 2 end-to-end: the solver on the board (SPEC §18.4).
import { expect, test } from '@playwright/test';
import { raccogliErrori } from './aiuti';
import { metti, punto } from './strumenti-lavagna';

test('test 38: piano inclinato e blocco, N e P nell’ispettore con i valori giusti', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await metti(page, 'Piano inclinato', 200, 500);
  // dropped into the plane: it comes out onto the slope and lies flat on it (SPEC §9.3)
  await metti(page, 'Blocco', 380, 420);
  const ispettore = page.getByRole('complementary');
  await expect(ispettore.getByLabel('Angolo')).toHaveValue('30°');
  const tabella = ispettore.getByRole('table');
  // m = 1 kg, θ = 30°, smooth: P = mg, N = mg cos θ, a = g sin θ
  await expect(tabella.getByRole('row', { name: /^P/ })).toContainText('9,81 N');
  await expect(tabella.getByRole('row', { name: /^N/ })).toContainText('8,50 N');
  await expect(tabella.getByRole('row', { name: /^a\s/ }).first()).toContainText('4,91 m/s²');
  await expect(page.getByTestId('stato-sistema')).toContainText('Non in equilibrio');

  // with enough friction it stays still: f_s = mg sin θ
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  await page.getByText('Non in equilibrio').waitFor();
  expect(errori).toEqual([]);
});

test('test 45: ogni esempio si apre senza errori in console', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Esempi' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Esempi' });
  const titoli = await dialogo.getByRole('button').allTextContents();
  const esempi = titoli.filter((x) => x !== 'Chiudi');
  expect(esempi.length).toBeGreaterThanOrEqual(12);
  await page.getByRole('button', { name: 'Chiudi' }).click();
  for (const titolo of esempi) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Esempi' }).click();
    await dialogo.getByRole('button', { name: titolo, exact: true }).click();
    await expect(page.getByLabel('Nome della lavagna')).toHaveValue(titolo);
    await expect(page.getByTestId('stato-sistema')).not.toContainText('Non trovo forze coerenti');
  }
  expect(errori).toEqual([]);
});

test('decisioni 40–42: verso degli assi, termini positivi prima, lettera del cuneo', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await metti(page, 'Piano inclinato', 200, 500);
  await metti(page, 'Blocco', 380, 420);
  const ispettore = page.getByRole('complementary');
  const tex = (k: number) => page.getByTestId(`equazione-${k}`).locator('annotation').first();
  // x′ down the slope: the weight pulls along +x′; along y′ the normal comes first
  await expect(tex(0)).toHaveText(/= P\\,\\sin 30\^\\circ = m/);
  await expect(tex(1)).toHaveText(/= N - P\\,\\cos 30\^\\circ = m/);
  // x′ up the slope, for the whole exercise
  await ispettore.getByLabel('Verso di x′').selectOption('su');
  await expect(tex(0)).toHaveText(/= -P\\,\\sin 30\^\\circ = m/);

  // the plane becomes a movable wedge: it takes the first free letter, B (the block is A)
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  const p = await punto(page, 230, 490);
  await page.mouse.click(p.x, p.y);
  await expect(ispettore.getByLabel('Lettera (nei pedici)')).toBeHidden();
  await ispettore.getByLabel('Cuneo mobile (scivola sul suolo)').check();
  await expect(ispettore.getByLabel('Lettera (nei pedici)')).toHaveValue('B');
  await expect(ispettore.getByLabel('Massa')).toHaveValue(/^5(,0+)?\skg$/);
  expect(errori).toEqual([]);
});

test('decisione 45: cambiando l’angolo del piano il blocco appoggiato lo segue', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await metti(page, 'Piano inclinato', 200, 500);
  await metti(page, 'Blocco', 380, 420);
  const stato = page.getByTestId('stato-sistema');
  await expect(stato).toContainText('4,91 m/s²');

  const ispettore = page.getByRole('complementary');
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  const p = await punto(page, 230, 490);
  await page.mouse.click(p.x, p.y);
  const angolo = ispettore.getByLabel('Inclinazione');
  await angolo.fill('45');
  await angolo.press('Enter');
  await expect(angolo).toHaveValue('45°');
  // still on the slope: a = g sin 45°, not free fall (9,81)
  await expect(stato).toContainText('6,94 m/s²');

  // one undo step brings back plane and block together
  await page.getByRole('button', { name: 'Annulla', exact: true }).click();
  await expect(stato).toContainText('4,91 m/s²');
  expect(errori).toEqual([]);
});
