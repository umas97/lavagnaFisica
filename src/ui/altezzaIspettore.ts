// Height of the inspector strip on phones (STATO.md decision 39): it starts at max(160 px, 25 %)
// and the user drags its top edge to resize it. The chosen height is remembered in localStorage,
// a per-device convenience like the theme: not in the document, and the app works without it.

const CHIAVE = 'lavagna-fisica.altezzaIspettore';
/** Never shorter than this, CSS px: the title and one field stay visible. */
export const ALTEZZA_MIN = 120;
/** Never taller than this share of the screen: the board stays usable. */
export const QUOTA_MAX = 0.7;
/** Keyboard step, CSS px. */
export const PASSO = 24;

/** The height kept within [ALTEZZA_MIN, QUOTA_MAX · schermo]. */
export function limitaAltezza(altezza: number, altezzaSchermo: number): number {
  const max = Math.max(ALTEZZA_MIN, Math.round(altezzaSchermo * QUOTA_MAX));
  return Math.min(max, Math.max(ALTEZZA_MIN, Math.round(altezza)));
}

/** The default of decision 23: max(160 px, 25 % of the screen). */
export const altezzaPredefinita = (altezzaSchermo: number): number =>
  Math.max(160, Math.round(altezzaSchermo * 0.25));

export function leggiAltezza(): number | null {
  try {
    const n = Number(localStorage.getItem(CHIAVE));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function salvaAltezza(altezza: number): void {
  try {
    localStorage.setItem(CHIAVE, String(altezza));
  } catch {
    // not remembered, but still applied
  }
}
