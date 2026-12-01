// Adaptive grid with 1-2-5 steps and scale bar (SPEC §9.1). Pure functions.

/** The smallest 1-2-5 value (…, 0.1, 0.2, 0.5, 1, 2, 5, 10, …) that is at least `minimo`. */
export function passo125(minimo: number): number {
  if (!(minimo > 0) || !Number.isFinite(minimo)) return 1;
  const esp = Math.floor(Math.log10(minimo));
  for (let e = esp - 1; e <= esp + 1; e++) {
    for (const m of [1, 2, 5]) {
      const v = m * 10 ** e;
      // tolerance for binary noise: 0.2 is 2·10⁻¹, not a hair more than 0.2
      if (v >= minimo * (1 - 1e-9)) return Number(v.toPrecision(12));
    }
  }
  return 10 ** (esp + 1);
}

/** Minimum distance between minor grid lines, CSS px. */
export const PASSO_MINIMO_PX = 24;

export interface Griglia {
  /** Minor step, m (a 1-2-5 value). */
  readonly passo: number;
  /** Major step, m: always the power of ten at or above the minor step. */
  readonly passoForte: number;
}

export function griglia(scala: number): Griglia {
  const passo = passo125(PASSO_MINIMO_PX / scala);
  const passoForte = 10 ** Math.ceil(Math.log10(passo) - 1e-9);
  return { passo, passoForte: passoForte === passo ? passo * 10 : passoForte };
}

/** Indices k of the lines k·passo between `da` and `a` (at most `limite` of them). */
export function linee(da: number, a: number, passo: number, limite = 2000): number[] {
  const primo = Math.ceil(da / passo);
  const ultimo = Math.floor(a / passo);
  const indici: number[] = [];
  for (let k = primo; k <= ultimo && indici.length < limite; k++) indici.push(k);
  return indici;
}

/** Whether line k of a grid with step `passo` falls on a major line of step `passoForte`. */
export function eForte(k: number, passo: number, passoForte: number): boolean {
  const rapporto = Math.round(passoForte / passo);
  return rapporto > 0 && k % rapporto === 0;
}

/** Scale bar: a 1-2-5 length about `idealePx` CSS px long. */
export function barraDiScala(scala: number, idealePx = 100): { lunghezza: number; px: number } {
  const lunghezza = passo125((idealePx * 0.6) / scala);
  return { lunghezza, px: lunghezza * scala };
}

/** Rounds `valore` to the nearest multiple of `passo` (snap to grid). */
export function agganciaA(valore: number, passo: number): number {
  return Number((Math.round(valore / passo) * passo).toPrecision(15));
}
