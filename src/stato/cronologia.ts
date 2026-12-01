// Undo/redo history of the scene (SPEC §9.3, test 37), built on Immer patches. Pure functions:
// the store in ./documento.ts holds the state, these compute the next one.
//
// A gesture (a drag, a rotation, a pen stroke) may change the scene many times, but it counts as
// one step: changes made while a gesture is open are merged into a single step when it closes.
import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from 'immer';
import type { Scena } from '../fisica/modello/scena';

enablePatches();

/** At least 200 steps are required (SPEC §9.3); older steps are dropped beyond this. */
export const LIMITE_PASSI = 500;

export interface Passo {
  readonly avanti: readonly Patch[];
  readonly indietro: readonly Patch[];
}

export interface Cronologia {
  /** Oldest first. */
  readonly passato: readonly Passo[];
  /** Next redo first. */
  readonly futuro: readonly Passo[];
  /** The step being built by the open gesture, or null. */
  readonly gesto: Passo | null;
}

export interface Esito {
  readonly scena: Scena;
  readonly cronologia: Cronologia;
}

export const cronologiaVuota = (): Cronologia => ({ passato: [], futuro: [], gesto: null });

export type Ricetta = (bozza: Draft<Scena>) => void;

function aggiungi(passato: readonly Passo[], passo: Passo): Passo[] {
  const nuovo = [...passato, passo];
  return nuovo.length > LIMITE_PASSI ? nuovo.slice(nuovo.length - LIMITE_PASSI) : nuovo;
}

function unisci(a: Passo, b: Passo): Passo {
  return { avanti: [...a.avanti, ...b.avanti], indietro: [...b.indietro, ...a.indietro] };
}

/** Applies a change to the scene and records it (in the open gesture, if there is one). */
export function modifica(scena: Scena, cronologia: Cronologia, ricetta: Ricetta): Esito {
  const [nuova, avanti, indietro] = produceWithPatches(scena, ricetta);
  if (avanti.length === 0) return { scena, cronologia };
  const passo: Passo = { avanti, indietro };
  if (cronologia.gesto) {
    return { scena: nuova, cronologia: { ...cronologia, gesto: unisci(cronologia.gesto, passo) } };
  }
  return {
    scena: nuova,
    cronologia: { passato: aggiungi(cronologia.passato, passo), futuro: [], gesto: null },
  };
}

export function iniziaGesto(cronologia: Cronologia): Cronologia {
  if (cronologia.gesto) return cronologia;
  return { ...cronologia, gesto: { avanti: [], indietro: [] } };
}

/** Closes the gesture: everything it changed becomes one step. */
export function concludiGesto(cronologia: Cronologia): Cronologia {
  const { gesto } = cronologia;
  if (!gesto) return cronologia;
  if (gesto.avanti.length === 0) return { ...cronologia, gesto: null };
  return { passato: aggiungi(cronologia.passato, gesto), futuro: [], gesto: null };
}

/** Abandons the gesture (Esc during a drag): the scene goes back to how it was before it. */
export function annullaGesto(scena: Scena, cronologia: Cronologia): Esito {
  const { gesto } = cronologia;
  if (!gesto) return { scena, cronologia };
  return {
    scena: applyPatches(scena, gesto.indietro as Patch[]),
    cronologia: { ...cronologia, gesto: null },
  };
}

export function annulla(scena: Scena, cronologia: Cronologia): Esito {
  const c = concludiGesto(cronologia);
  const passo = c.passato.at(-1);
  if (!passo) return { scena, cronologia: c };
  return {
    scena: applyPatches(scena, passo.indietro as Patch[]),
    cronologia: { passato: c.passato.slice(0, -1), futuro: [passo, ...c.futuro], gesto: null },
  };
}

export function ripeti(scena: Scena, cronologia: Cronologia): Esito {
  const c = concludiGesto(cronologia);
  const [passo, ...resto] = c.futuro;
  if (!passo) return { scena, cronologia: c };
  return {
    scena: applyPatches(scena, passo.avanti as Patch[]),
    cronologia: { passato: aggiungi(c.passato, passo), futuro: resto, gesto: null },
  };
}

export const puoAnnullare = (c: Cronologia): boolean =>
  c.passato.length > 0 || (c.gesto?.avanti.length ?? 0) > 0;
export const puoRipetere = (c: Cronologia): boolean => c.futuro.length > 0;
