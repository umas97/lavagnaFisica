// Phase 1 end-to-end: the infinite board (SPEC §9, §10, §12). Tests 40 and 43 of §18.4, plus the
// flows around them: palette, inspector, undo, link, boards list, presentation mode.
import { expect, test } from '@playwright/test';
import { nuovoDocumento } from '../../src/documento/file';
import { scenaDiVentiOggetti } from '../unit/scene-di-prova';
import { raccogliErrori } from './aiuti';
import {
  camera,
  dito,
  dueFotogrammi,
  frammento,
  lavagna,
  metti,
  punto,
  trascinaDito,
} from './strumenti-lavagna';

const descrizione = (page: import('@playwright/test').Page) => page.locator('#descrizione-lavagna');

test('si mette un blocco dalla tavolozza e si modifica nell’ispettore', async ({ page }) => {
  const errori = raccogliErrori(page);
  await page.goto('/');
  await metti(page, 'Blocco', 300, 250);
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Blocco A.');

  const ispettore = page.getByRole('complementary');
  await expect(ispettore.getByRole('heading', { level: 2 })).toHaveText('Blocco · A');
  const massa = ispettore.getByLabel('Massa');
  await expect(massa).toHaveValue('1\u00a0kg');

  await massa.fill('200 g');
  await massa.press('Enter');
  await expect(massa).toHaveValue('200\u00a0g');

  // an incompatible unit is an error in the field, never a wrong value in silence (SPEC §8.3)
  await massa.fill('5 N');
  await massa.press('Enter');
  await expect(ispettore.getByRole('alert')).toHaveText('Unità non compatibile con questa grandezza.');
  await massa.press('Escape');
  await expect(massa).toHaveValue('200\u00a0g');

  // undo brings back 1 kg, redo 200 g
  await page.getByRole('button', { name: 'Annulla', exact: true }).click();
  await expect(massa).toHaveValue('1\u00a0kg');
  await page.getByRole('button', { name: 'Ripeti', exact: true }).click();
  await expect(massa).toHaveValue('200\u00a0g');
  expect(errori).toEqual([]);
});

test('trascinare con il mouse è un solo passo da annullare', async ({ page }) => {
  await page.goto('/');
  await metti(page, 'Disco', 300, 250);
  const x = page.getByRole('complementary').getByLabel('x', { exact: true });
  const prima = await x.inputValue();
  const a = await punto(page, 300, 250);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 120, a.y, { steps: 15 });
  await page.mouse.up();
  await expect(x).not.toHaveValue(prima);
  await page.keyboard.press('Control+z');
  await expect(x).toHaveValue(prima);
  await page.keyboard.press('Control+z');
  await expect(descrizione(page)).toHaveText('La lavagna è vuota.');
});

test('test 40: ricaricando la pagina la lavagna è com’era', async ({ page }) => {
  await page.goto('/');
  await metti(page, 'Suolo', 300, 400);
  await metti(page, 'Blocco', 300, 300);
  const titolo = page.getByLabel('Nome della lavagna');
  await titolo.fill('Esercizio del piano');
  await titolo.press('Enter');
  // without a selection the inspector closes: the view is the one the reloaded page will have
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  await expect(page.getByTestId('stato-salvataggio')).toHaveAttribute('data-stato', 'salvato');
  const vista = await camera(page);

  await page.reload();
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Suolo 1, Blocco A.');
  await expect(titolo).toHaveValue('Esercizio del piano');
  // the board fits its size on the frame after the layout settles
  await expect.poll(async () => (await camera(page)).scala).toBeCloseTo(vista.scala, 9);
  const dopo = await camera(page);
  expect(dopo.x).toBeCloseTo(vista.x, 6);
  expect(dopo.y).toBeCloseTo(vista.y, 6);
});

test('test 43: gesti touch — pan con un dito, pinch con due, trascinamento di un oggetto', async ({
  page,
}) => {
  await page.goto('/');
  await metti(page, 'Blocco', 300, 250);
  await page.getByRole('button', { name: 'Chiudi l’ispettore' }).click();
  await expect(page.getByRole('complementary')).toBeHidden();
  await dueFotogrammi(page);
  const c0 = await camera(page);

  // one finger on the background: the view follows it
  await trascinaDito(page, [500, 400], [450, 375]);
  const c1 = await camera(page);
  expect((c1.x - c0.x) * c0.scala).toBeCloseTo(50, 4);
  expect((c1.y - c0.y) * c0.scala).toBeCloseTo(-25, 4);
  expect(c1.scala).toBe(c0.scala);

  // two fingers moving apart: zoom ×2 around their midpoint
  await dito(page, 'pointerdown', 1, 350, 300);
  await dito(page, 'pointerdown', 2, 450, 300);
  for (let i = 1; i <= 10; i++) {
    await dito(page, 'pointermove', 1, 350 - 5 * i, 300);
    await dito(page, 'pointermove', 2, 450 + 5 * i, 300);
  }
  await dito(page, 'pointerup', 1, 300, 300);
  await dito(page, 'pointerup', 2, 500, 300);
  const c2 = await camera(page);
  expect(c2.scala / c1.scala).toBeCloseTo(2, 6);

  // one finger on the block: it moves, the view does not. The block was at (300, 250), the pan
  // took it to (250, 225), the zoom ×2 around (400, 300) to (100, 150).
  await dito(page, 'pointerdown', 1, 100, 150);
  await dito(page, 'pointerup', 1, 100, 150);
  const ispettore = page.getByRole('complementary');
  await expect(ispettore.getByRole('heading', { level: 2 })).toHaveText('Blocco · A');
  const x = ispettore.getByLabel('x', { exact: true });
  const prima = await x.inputValue();
  const scala = (await camera(page)).scala;
  await trascinaDito(page, [100, 150], [180, 150]);
  await expect(x).not.toHaveValue(prima);
  expect((await camera(page)).scala).toBe(scala);
});

test('un link apre la scena in una lavagna nuova, senza toccare quella aperta', async ({ page }) => {
  await page.goto('/');
  await metti(page, 'Disco', 300, 250);
  await expect(page.getByTestId('stato-salvataggio')).toHaveAttribute('data-stato', 'salvato');

  const documento = { ...nuovoDocumento('Venti oggetti', new Date()), scena: scenaDiVentiOggetti() };
  await page.goto(`/${await frammento(documento)}`);
  await expect(page.getByLabel('Nome della lavagna')).toHaveValue('Venti oggetti');
  await expect(descrizione(page)).toContainText('Blocco');
  await expect(page).not.toHaveURL(/#s=/);

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Le mie lavagne' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Le mie lavagne' });
  await expect(dialogo.getByRole('listitem')).toHaveCount(2);
});

test('un link danneggiato dà un messaggio e non una pagina bianca', async ({ page }) => {
  await page.goto('/#s=questo-non-e-un-link-valido');
  await expect(page.getByRole('alert')).toContainText('Il link è incompleto o danneggiato');
  await expect(lavagna(page)).toBeVisible();
});

test('le mie lavagne: nuova, apri, elimina con conferma', async ({ page }) => {
  await page.goto('/');
  await metti(page, 'Blocco', 200, 200);
  await page.getByLabel('Nome della lavagna').fill('Prima');
  await page.getByLabel('Nome della lavagna').press('Enter');

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Nuova lavagna' }).click();
  await expect(descrizione(page)).toHaveText('La lavagna è vuota.');
  await metti(page, 'Disco', 200, 200);

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Le mie lavagne' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Le mie lavagne' });
  await expect(dialogo.getByRole('listitem')).toHaveCount(2);
  await dialogo.getByRole('button', { name: /^Prima/ }).click();
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Blocco A.');

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Le mie lavagne' }).click();
  await dialogo.getByRole('button', { name: 'Elimina: Prima' }).click();
  await dialogo.getByRole('button', { name: 'Elimina', exact: true }).click();
  await expect(dialogo.getByRole('listitem')).toHaveCount(1);
});

test('modalità presentazione: interfaccia al 150 % e uscita sempre visibile', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Modalità presentazione' }).click();
  await expect(page.locator('html')).toHaveClass(/presentazione/);
  await expect(page.getByLabel('Nome della lavagna')).toBeHidden();
  await page.getByRole('button', { name: 'Esci dalla presentazione' }).click();
  await expect(page.getByLabel('Nome della lavagna')).toBeVisible();
});

test('l’aggancio alla griglia è acceso all’avvio (decisione 36)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Aggancia alla griglia' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('la maniglia d’angolo ridimensiona il blocco', async ({ page }) => {
  await page.goto('/');
  // free geometry: the measures below assume the block exactly where the mouse put it
  await page.getByRole('button', { name: 'Aggancia alla griglia' }).click();
  await metti(page, 'Blocco', 300, 250);
  const ispettore = page.getByRole('complementary');
  const larghezza = ispettore.getByLabel('Larghezza');
  await expect(larghezza).toHaveValue('60 cm');
  const { scala } = await camera(page);
  // the top-right corner of a 0.6 × 0.4 m block centred at (300, 250)
  const angolo = await punto(page, 300 + 0.3 * scala, 250 - 0.2 * scala);
  await page.mouse.move(angolo.x, angolo.y);
  await page.mouse.down();
  await page.mouse.move(angolo.x + 0.2 * scala, angolo.y, { steps: 6 });
  await page.mouse.up();
  // 1 m, within the pixel the browsers round the mouse to
  await expect(larghezza).not.toHaveValue(/^60\scm$/);
  const testo = await larghezza.inputValue();
  const metri = Number.parseFloat(testo.replace(',', '.')) / (testo.endsWith('cm') ? 100 : 1);
  expect(Math.abs(metri - 1)).toBeLessThan(2.5 / scala);
  await page.keyboard.press('Control+z');
  await expect(larghezza).toHaveValue('60 cm');
});

test('menu contestuale con il clic destro: duplica', async ({ page }) => {
  await page.goto('/');
  await metti(page, 'Disco', 300, 250);
  const p = await punto(page, 300, 250);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await page.getByRole('button', { name: 'Duplica' }).first().click();
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Disco A, Disco B.');
});

test('selezione col rettangolo, Canc, copia e incolla', async ({ page }) => {
  await page.goto('/');
  await metti(page, 'Punto materiale', 200, 200);
  await metti(page, 'Punto materiale', 260, 220);
  await metti(page, 'Blocco', 600, 400);
  await page.keyboard.press('Escape');
  const a = await punto(page, 150, 150);
  const b = await punto(page, 320, 280);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('complementary').getByRole('heading', { level: 2 })).toHaveText(
    '2 oggetti selezionati',
  );
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Delete');
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Blocco C.');
  await page.keyboard.press('Control+v');
  await expect(descrizione(page)).toHaveText(
    'Sulla lavagna: Blocco C, Punto materiale A, Punto materiale B.',
  );
});

test('testo: si scrive sulla lavagna e si corregge toccandolo di nuovo', async ({ page }) => {
  await page.goto('/');
  await expect(lavagna(page)).toBeVisible();
  await page.keyboard.press('t');
  const p = await punto(page, 300, 200);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.type('Forza peso');
  await page.keyboard.press('Escape');
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Testo «Forza peso».');

  const q = await punto(page, 310, 210);
  await page.mouse.click(q.x, q.y);
  await page.mouse.click(q.x, q.y);
  const editor = page.getByRole('textbox', { name: 'Testo' }).first();
  await expect(editor).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.type(' P');
  await page.keyboard.press('Escape');
  await expect(descrizione(page)).toHaveText('Sulla lavagna: Testo «Forza peso P».');
});

test.describe('sul telefono', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('la vista parte larga 4 m (decisione 37)', async ({ page }) => {
    await page.goto('/');
    const box = await lavagna(page).boundingBox();
    const { scala } = await camera(page);
    expect(box!.width / scala).toBeCloseTo(4, 6);
  });

  test('l’ispettore si ridimensiona trascinando il bordo e se lo ricorda (decisione 39)', async ({
    page,
  }) => {
    await page.goto('/');
    await metti(page, 'Blocco', 195, 250);
    const ispettore = page.getByRole('complementary');
    const maniglia = ispettore.getByRole('separator', { name: /Altezza dell’ispettore/ });
    await ispettore.getByRole('button', { name: 'Mostra i dettagli' }).click();
    const prima = (await ispettore.boundingBox())!.height;
    expect(prima).toBeCloseTo(211, 0);

    const m = (await maniglia.boundingBox())!;
    await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2);
    await page.mouse.down();
    await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2 - 120, { steps: 6 });
    await page.mouse.up();
    const dopo = (await ispettore.boundingBox())!.height;
    expect(dopo).toBeGreaterThan(prima + 100);

    // the keyboard works too, and the height never goes below the minimum
    await maniglia.focus();
    for (let i = 0; i < 20; i++) await maniglia.press('ArrowDown');
    await expect.poll(async () => (await ispettore.boundingBox())!.height).toBeCloseTo(120, 0);
    await maniglia.press('ArrowUp');

    // remembered on this device: after a reload the inspector opens at the same height
    await page.reload();
    await expect(descrizione(page)).toContainText('Blocco A');
    // the board is taller without the inspector, so select by keyboard rather than by position
    await page.keyboard.press('ControlOrMeta+a');
    await ispettore.getByRole('button', { name: 'Mostra i dettagli' }).click();
    await expect.poll(async () => (await ispettore.boundingBox())!.height).toBeCloseTo(144, 0);
  });

  test('l’ispettore parte sempre chiuso: solo il titolo, i dettagli a richiesta', async ({ page }) => {
    await page.goto('/');
    await metti(page, 'Blocco', 120, 250);
    const ispettore = page.getByRole('complementary');
    await expect(ispettore.getByRole('heading', { level: 2 })).toHaveText('Blocco · A');
    const massa = ispettore.getByLabel('Massa');
    await expect(massa).toBeHidden();
    expect((await ispettore.boundingBox())!.height).toBeLessThan(80);

    const mostra = ispettore.getByRole('button', { name: 'Mostra i dettagli' });
    await mostra.click();
    await expect(massa).toBeVisible();
    await ispettore.getByRole('button', { name: 'Nascondi i dettagli' }).click();
    await expect(massa).toBeHidden();

    // a new selection starts closed again, even if the previous one was open
    await mostra.click();
    await metti(page, 'Disco', 280, 250);
    await expect(ispettore.getByRole('heading', { level: 2 })).toHaveText('Disco · B');
    await expect(ispettore.getByLabel('Raggio')).toBeHidden();
    await expect(ispettore.getByRole('button', { name: 'Mostra i dettagli' })).toBeVisible();
  });
});
