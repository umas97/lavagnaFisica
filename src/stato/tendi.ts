// While the scene is being built, ropes and massless rods follow the geometry: their length is
// the distance between their ends (through the pulleys), so moving a body never leaves a rope
// "too short" (SPEC §15) or a rod at a length nobody chose. The simulation (Phase 3) starts from
// these lengths and keeps them.
import type { Draft } from 'immer';
import { indice, puntoAggancio } from '../fisica/geometria/agganci';
import { percorsoFune } from '../fisica/geometria/fune';
import type { Oggetto, Scena } from '../fisica/modello/scena';

export function tendi(scena: Draft<Scena>): void {
  const oggetti = scena.oggetti as Oggetto[];
  // a plain array (not the draft's): the index is cached per array
  const ix = indice([...oggetti]);
  for (const o of oggetti) {
    if (o.tipo === 'fune') {
      const l = percorsoFune(o, ix)?.lunghezza;
      if (l !== undefined && l > 0 && l !== o.lunghezza) o.lunghezza = l;
    } else if (o.tipo === 'asta_rigida') {
      const a = puntoAggancio(ix, o.a);
      const b = puntoAggancio(ix, o.b);
      const l = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
      if (l > 0 && l !== o.lunghezza) o.lunghezza = l;
    }
  }
}
