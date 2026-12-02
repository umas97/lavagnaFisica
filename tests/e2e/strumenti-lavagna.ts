// Helpers for the board end-to-end tests: placing objects, synthetic touch pointers, reading the
// camera the board exposes in data- attributes, and building link fragments in Node.
import type { Locator, Page } from '@playwright/test';
import { codificaLink, frammentoPerLink } from '../../src/documento/link';
import type { Documento } from '../../src/documento/tipi';

export const lavagna = (page: Page): Locator => page.getByTestId('lavagna');

/** Screen point (page coordinates) at (x, y) CSS px inside the board. */
export async function punto(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = await lavagna(page).boundingBox();
  if (!box) throw new Error('lavagna non visibile');
  return { x: box.x + x, y: box.y + y };
}

/** Places an object of the palette at board point (x, y). */
export async function metti(page: Page, nome: string, x: number, y: number): Promise<void> {
  await page.getByRole('button', { name: 'Aggiungi un oggetto' }).click();
  await page.getByRole('button', { name: nome, exact: true }).click();
  const p = await punto(page, x, y);
  await page.mouse.click(p.x, p.y);
}

export async function camera(page: Page): Promise<{ scala: number; x: number; y: number }> {
  const el = lavagna(page);
  const scala = Number(await el.getAttribute('data-scala'));
  const [x, y] = ((await el.getAttribute('data-centro')) ?? '0 0').split(' ').map(Number);
  return { scala, x: x ?? 0, y: y ?? 0 };
}

/** Dispatches a touch pointer event on the board at board point (x, y). */
export async function dito(
  page: Page,
  tipo: 'pointerdown' | 'pointermove' | 'pointerup',
  id: number,
  x: number,
  y: number,
) {
  const p = await punto(page, x, y);
  await lavagna(page).evaluate(
    (el, a) => {
      el.dispatchEvent(
        new PointerEvent(a.tipo, {
          pointerId: a.id,
          pointerType: 'touch',
          isPrimary: a.id === 1,
          clientX: a.x,
          clientY: a.y,
          button: 0,
          buttons: a.tipo === 'pointerup' ? 0 : 1,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { tipo, id, x: p.x, y: p.y },
  );
}

/** A finger dragged from a to b in `passi` steps. */
export async function trascinaDito(page: Page, a: [number, number], b: [number, number], passi = 8) {
  await dito(page, 'pointerdown', 1, ...a);
  for (let i = 1; i <= passi; i++) {
    await dito(
      page,
      'pointermove',
      1,
      a[0] + ((b[0] - a[0]) * i) / passi,
      a[1] + ((b[1] - a[1]) * i) / passi,
    );
  }
  await dito(page, 'pointerup', 1, ...b);
}

export async function frammento(documento: Documento): Promise<string> {
  return frammentoPerLink(await codificaLink(documento));
}

/**
 * Waits until the board has handled resizes and drawn: its view (scale, centre) stays the same
 * for two animation frames in a row (it fits a new size on the frame after the layout settles).
 */
export async function dueFotogrammi(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const el = document.querySelector<HTMLCanvasElement>('[data-testid="lavagna"]');
    const vista = () => `${el?.dataset.scala} ${el?.dataset.centro} ${el?.width}x${el?.height}`;
    const fotogramma = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));
    let prima = vista();
    let ferma = 0;
    for (let i = 0; i < 20 && ferma < 2; i++) {
      await fotogramma();
      const ora = vista();
      ferma = ora === prima ? ferma + 1 : 0;
      prima = ora;
    }
  });
}
