// Operations on the selection (SPEC §9.3): delete, duplicate, copy and paste, move. They work on
// an Immer draft of the scene and are recorded by the history like any other change.
import { current, isDraft, type Draft } from 'immer';
import type { Aggancio } from '../fisica/modello/collegamenti';
import { isCorpo, riferimenti, type Oggetto, type Scena } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { trasla } from '../lavagna/forme';
import { nomeCorpoLibero } from './nuoviOggetti';

/**
 * Deletes the objects and everything that hangs on them (a spring on a deleted body, a rope over a
 * deleted pulley, the friction set for a pair): the scene never refers to a missing object.
 */
export function elimina(scena: Draft<Scena>, ids: readonly string[]): void {
  const via = new Set(ids);
  // links can hang on pulleys that hang on bodies: repeat until nothing more goes
  for (let cambiato = true; cambiato;) {
    cambiato = false;
    for (const o of scena.oggetti as Oggetto[]) {
      if (!via.has(o.id) && riferimenti(o).some((r) => via.has(r))) {
        via.add(o.id);
        cambiato = true;
      }
    }
  }
  scena.oggetti = scena.oggetti.filter((o) => !via.has(o.id));
  if (scena.coppie) scena.coppie = scena.coppie.filter((c) => !via.has(c.a) && !via.has(c.b));
}

export function sposta(scena: Draft<Scena>, ids: readonly string[], d: Vec2): void {
  if (d.x === 0 && d.y === 0) return;
  const quali = new Set(ids);
  for (const o of scena.oggetti) if (quali.has(o.id)) trasla(o as Oggetto, d);
}

/** Deep copies of the objects with these ids, in drawing order (for the clipboard). */
export function copia(scena: Scena, ids: readonly string[]): Oggetto[] {
  const quali = new Set(ids);
  return structuredClone(scena.oggetti.filter((o) => quali.has(o.id)));
}

/**
 * Adds copies of `oggetti` moved by `d`, with new ids and, for bodies, new free names (ids are
 * renumbered when pasting from another board too: STATO.md decision 15). Returns the new ids.
 */
export function incolla(scena: Draft<Scena>, oggetti: readonly Oggetto[], d: Vec2): string[] {
  const nuovi: string[] = [];
  // the copies of links hang on the copies of their bodies; on the originals if those were not
  // copied and are on this board; links that would hang on nothing are left out
  const rinomina = new Map<string, string>();
  for (const o of oggetti) rinomina.set(o.id, `o${scena.prossimoId + rinomina.size}`);
  const presenti = new Set(scena.oggetti.map((o) => o.id));
  const mappa = (id: string) => rinomina.get(id) ?? id;
  const risolvibile = (o: Oggetto) => riferimenti(o).every((r) => rinomina.has(r) || presenti.has(r));
  const base = scena.prossimoId;
  scena.prossimoId += rinomina.size;
  for (const originale of oggetti) {
    if (!risolvibile(originale)) continue;
    const o = rimappa(structuredClone(originale) as Oggetto, mappa);
    o.id = rinomina.get(originale.id) ?? `o${base}`;
    if (isCorpo(o)) o.nome = nomeCorpoLibero(scena.oggetti as Oggetto[]);
    trasla(o, d);
    (scena.oggetti as Oggetto[]).push(o);
    nuovi.push(o.id);
  }
  return nuovi;
}

/** Points the references of a copied link to the copies (`mappa` maps old ids to new ones). */
function rimappa(o: Oggetto, mappa: (id: string) => string): Oggetto {
  const ag = (a: Aggancio): Aggancio => (a.corpo === null ? a : { ...a, corpo: mappa(a.corpo) });
  switch (o.tipo) {
    case 'molla':
    case 'asta_rigida':
      return { ...o, a: ag(o.a), b: ag(o.b) };
    case 'fune':
      return {
        ...o,
        a: ag(o.a),
        b: ag(o.b),
        percorso: o.percorso.map((p) => ({ ...p, carrucola: mappa(p.carrucola) })),
      };
    case 'carrucola':
      return { ...o, centro: ag(o.centro) };
    case 'forza':
      return { ...o, corpo: mappa(o.corpo) };
    default:
      return o;
  }
}

export function duplica(scena: Draft<Scena>, ids: readonly string[], d: Vec2): string[] {
  const base = (isDraft(scena) ? current(scena) : scena) as Scena;
  return incolla(scena, copia(base, ids), d);
}

/** Brings the objects to the front (end of the drawing order) or sends them to the back. */
export function riordina(scena: Draft<Scena>, ids: readonly string[], verso: 'davanti' | 'dietro'): void {
  const quali = new Set(ids);
  const scelti = scena.oggetti.filter((o) => quali.has(o.id));
  const altri = scena.oggetti.filter((o) => !quali.has(o.id));
  scena.oggetti = verso === 'davanti' ? [...altri, ...scelti] : [...scelti, ...altri];
}
