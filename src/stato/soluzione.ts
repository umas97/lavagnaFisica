// The solution of the open scene (SPEC §5.2): computed once per scene (Immer gives a new object
// on every change) and read by the renderer and the panels, which never compute physics.
import { risolvi } from '../fisica/risolvi';
import type { Scena } from '../fisica/modello/scena';
import type { Soluzione } from '../fisica/soluzione';
import { useDocumento } from './documento';

const cache = new WeakMap<Scena, Soluzione>();

const NON_RISOLTA: Soluzione = {
  corpi: new Map(),
  forze: [],
  avvisi: [{ tipo: 'non_risolto', oggetti: [] }],
  residuo: Infinity,
  valida: false,
};

export function soluzioneDi(scena: Scena): Soluzione {
  let s = cache.get(scena);
  if (!s) {
    try {
      s = risolvi(scena);
    } catch (errore) {
      // a bug in the engine must not take the board down: nothing is shown as computed
      console.error('Solutore', errore);
      s = NON_RISOLTA;
    }
    cache.set(scena, s);
  }
  return s;
}

export function useSoluzione(): Soluzione {
  return useDocumento((s) => soluzioneDi(s.documento.scena));
}
