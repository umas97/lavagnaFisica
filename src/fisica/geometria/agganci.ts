// Where links are attached in the world (SPEC §6.3). Pure geometry, shared by the solver and the
// renderer: a link drawn on the board is exactly the one the solver uses.
import type { Aggancio, Carrucola } from '../modello/collegamenti';
import type { Corpo } from '../modello/corpi';
import { isCorpo, type Oggetto } from '../modello/scena';
import { ruota, type Vec2 } from '../modello/vettore';

export interface Indice {
  readonly corpi: ReadonlyMap<string, Corpo>;
  readonly carrucole: ReadonlyMap<string, Carrucola>;
}

const cache = new WeakMap<readonly Oggetto[], Indice>();

/** Bodies and pulleys by id. Cached per array: Immer gives a new array on every change. */
export function indice(oggetti: readonly Oggetto[]): Indice {
  let i = cache.get(oggetti);
  if (!i) {
    const corpi = new Map<string, Corpo>();
    const carrucole = new Map<string, Carrucola>();
    for (const o of oggetti) {
      if (isCorpo(o)) corpi.set(o.id, o);
      else if (o.tipo === 'carrucola') carrucole.set(o.id, o);
    }
    i = { corpi, carrucole };
    cache.set(oggetti, i);
  }
  return i;
}

/** World point of an attachment, or null if its body is missing. */
export function puntoAggancio(ix: Indice, a: Aggancio): Vec2 | null {
  if (a.corpo === null) return a.punto;
  const c = ix.corpi.get(a.corpo);
  if (!c) return null;
  const r = ruota(a.punto, c.angolo);
  return { x: c.posizione.x + r.x, y: c.posizione.y + r.y };
}
