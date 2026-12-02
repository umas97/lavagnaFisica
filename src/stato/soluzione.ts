// The solution on screen (SPEC §5.2): of the scene being built, or of the simulated state while a
// simulation is shown. Computed once per scene or state (Immer and the simulation give a new
// object on every change) and read by the renderer and the panels, which never compute physics.
import { risolvi } from '../fisica/risolvi';
import type { Scena } from '../fisica/modello/scena';
import { istante, type StatoSimulazione } from '../fisica/simulazione/stato';
import type { Soluzione } from '../fisica/soluzione';
import { useDocumento } from './documento';
import { useSimulazione } from './simulazione';

const cache = new WeakMap<Scena, Soluzione>();

const NON_RISOLTA: Soluzione = {
  corpi: new Map(),
  forze: [],
  avvisi: [{ tipo: 'non_risolto', oggetti: [] }],
  residuo: Infinity,
  valida: false,
};

function calcola(scena: Scena, stato: StatoSimulazione | null): Soluzione {
  try {
    return stato ? risolvi(scena, istante(stato)) : risolvi(scena);
  } catch (errore) {
    // a bug in the engine must not take the board down: nothing is shown as computed
    console.error('Solutore', errore);
    return NON_RISOLTA;
  }
}

export function soluzioneDi(scena: Scena, stato: StatoSimulazione | null = null): Soluzione {
  let s = cache.get(scena);
  if (!s) {
    s = calcola(scena, stato);
    cache.set(scena, s);
  }
  return s;
}

/** The solution of what is on screen. */
export function soluzioneVisibile(): Soluzione {
  const corrente = useSimulazione.getState().corrente;
  return corrente
    ? soluzioneDi(corrente.scena, corrente)
    : soluzioneDi(useDocumento.getState().documento.scena);
}

export function useSoluzione(): Soluzione {
  const corrente = useSimulazione((s) => s.corrente);
  const scena = useDocumento((s) => s.documento.scena);
  return corrente ? soluzioneDi(corrente.scena, corrente) : soluzioneDi(scena);
}
