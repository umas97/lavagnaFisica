// Exactness of every computed quantity (SPEC §2.1). The number formatter always honours it:
// a value is never shown as exact unless the solver says so.
export const ESATTEZZE = ['esatta', 'integrata', 'indeterminata', 'non_valida'] as const;

export type Esattezza = (typeof ESATTEZZE)[number];

/** A computed scalar together with how far it can be trusted. */
export interface Grandezza {
  readonly valore: number;
  readonly esattezza: Esattezza;
}

/** The weakest of several exactnesses: combining quantities never makes them more exact. */
export function esattezzaPiuDebole(...valori: readonly Esattezza[]): Esattezza {
  let peggiore = 0;
  for (const e of valori) peggiore = Math.max(peggiore, ESATTEZZE.indexOf(e));
  return ESATTEZZE[peggiore] ?? 'esatta';
}
