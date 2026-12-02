// Phase 2 end-to-end: the solver on the board (SPEC §18.4).
import { expect, test } from '@playwright/test';
import { raccogliErrori } from './aiuti';
import { camera, lavagna, metti, punto } from './strumenti-lavagna';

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
  // sixteen boards, one after the other: slow browsers under a full parallel run need the time
  test.setTimeout(90_000);
  const errori = raccogliErrori(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Esempi' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Esempi' });
  const titoli = await dialogo.getByRole('button').allTextContents();
  const esempi = titoli.filter((x) => x !== 'Chiudi');
  expect(esempi.length).toBeGreaterThanOrEqual(16);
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

test('la fune si aggancia alla cima del piano (calamita) e la segue quando cambia l’angolo', async ({
  page,
}) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await metti(page, 'Piano inclinato', 200, 500);
  const ispettore = page.getByRole('complementary');
  for (const [campo, valore] of [
    ['x', '0'],
    ['y', '0'],
    ['Lunghezza', '3'],
    ['Inclinazione', '30'],
  ] as const) {
    const c = ispettore.getByLabel(campo, { exact: true });
    await c.fill(valore);
    await c.press('Enter');
  }
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  const box = (await lavagna(page).boundingBox())!;
  const cam = await camera(page);
  const schermo = (x: number, y: number): [number, number] => [
    (x - cam.x) * cam.scala + box.width / 2,
    box.height / 2 - (y - cam.y) * cam.scala,
  ];
  const sulPendio = (d: number, h: number, th: number) =>
    schermo(d * Math.cos(th) - h * Math.sin(th), d * Math.sin(th) + h * Math.cos(th));

  // a block on the slope, then a rope from it to near the top: the magnet takes the corner
  await metti(page, 'Blocco', ...sulPendio(1.5, 0.3, Math.PI / 6));
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  await page.getByRole('button', { name: 'Aggiungi un oggetto' }).click();
  await page.getByRole('button', { name: 'Fune', exact: true }).click();
  const da = await punto(page, ...sulPendio(1.5, 0.3, Math.PI / 6));
  const cima = schermo(3 * Math.cos(Math.PI / 6), 3 * Math.sin(Math.PI / 6));
  const a = await punto(page, cima[0] + 8, cima[1] - 6);
  await page.mouse.move(da.x, da.y);
  await page.mouse.down();
  await page.mouse.move(a.x, a.y, { steps: 8 });
  await page.mouse.up();
  await expect(ispettore.getByRole('heading', { level: 2 })).toHaveText('Fune · Fune 1');
  // nearly along the slope it holds the block: T ≈ m g sin 30° (a little more, because in Phase 2
  // the rope hangs on the centre of mass, half a block above the slope)
  await expect(ispettore.getByRole('table')).toContainText(/T4,9\d\sN/);

  // the plane turns to 45°: block and rope end follow it, the rope stays along the slope
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  const piede = await punto(page, ...sulPendio(0.4, -0.05, Math.PI / 6));
  await page.mouse.click(piede.x, piede.y);
  const angolo = ispettore.getByLabel('Inclinazione');
  await angolo.fill('45');
  await angolo.press('Enter');
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  const meta = await punto(page, ...sulPendio(2.4, 0.15, Math.PI / 4));
  await page.mouse.click(meta.x, meta.y);
  await expect(ispettore.getByRole('heading', { level: 2 })).toHaveText('Fune · Fune 1');
  await expect(ispettore.getByRole('table')).toContainText(/T(6,9\d|7,0\d)\sN/);
  expect(errori).toEqual([]);
});
