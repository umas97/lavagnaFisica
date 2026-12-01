// Handles on the selected object (SPEC §9.3): a rotation handle for bodies with an orientation,
// and shape handles that resize or reshape (block corner, radius, rod end, top of an inclined
// plane, wall top, ends of segments and arrows). Exact values are corrected in the inspector.
import type { Draft } from 'immer';
import type { Oggetto } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { ruota } from '../fisica/modello/vettore';
import { mondoASchermo, type Camera } from './camera';
import { eRuotabile, estremiAsta, riquadro, verticiPiano } from './forme';

export type Maniglia =
  | {
      readonly tipo: 'rotazione';
      /** Screen point the handle hangs from (the centre of the body). */
      readonly base: Vec2;
      /** Screen point of the handle. */
      readonly punto: Vec2;
    }
  | { readonly tipo: 'forma'; readonly chiave: ChiaveManiglia; readonly punto: Vec2 };

export type ChiaveManiglia = 'angolo' | 'raggio' | 'estremo' | 'cima' | 'a' | 'b';

/** Distance of the rotation handle above the body's box, CSS px. */
const DISTACCO_PX = 32;
/** Radius within which a touch grabs a handle: a 44 px target (SPEC §9.4). */
export const RAGGIO_PRESA_MANIGLIA = 22;
/** The steepest and the flattest inclined plane a handle can make. */
const ANGOLO_MIN = Math.PI / 180;
const ANGOLO_MAX = Math.PI / 2 - Math.PI / 180;

function puntiForma(o: Oggetto): [ChiaveManiglia, Vec2][] {
  switch (o.tipo) {
    case 'blocco': {
      const r = ruota({ x: o.larghezza / 2, y: o.altezza / 2 }, o.angolo);
      return [['angolo', { x: o.posizione.x + r.x, y: o.posizione.y + r.y }]];
    }
    case 'disco':
      return [['raggio', { x: o.posizione.x + o.raggio, y: o.posizione.y }]];
    case 'asta':
      return [['estremo', estremiAsta(o)[1]]];
    case 'guida_circolare':
      return [['raggio', { x: o.centro.x + o.raggio, y: o.centro.y }]];
    case 'piano_inclinato':
      return [['cima', verticiPiano(o)[1]]];
    case 'parete':
      return [['cima', { x: o.posizione.x, y: o.posizione.y + o.altezza }]];
    case 'segmento':
      return [
        ['a', o.a],
        ['b', o.b],
      ];
    case 'freccia':
      return [
        ['a', o.da],
        ['b', o.a],
      ];
    default:
      return [];
  }
}

export function maniglie(o: Oggetto, camera: Camera, spessore = 1): Maniglia[] {
  const elenco: Maniglia[] = puntiForma(o).map(([chiave, q]) => ({
    tipo: 'forma',
    chiave,
    punto: mondoASchermo(camera, q),
  }));
  if (eRuotabile(o)) {
    const b = riquadro(o, camera.scala);
    if (b) {
      const base = mondoASchermo(camera, o.posizione);
      // the handle sits on the body's own "up" direction, beyond its half-diagonal
      const meta = (Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y) / 2) * camera.scala;
      const d = meta + DISTACCO_PX * spessore;
      const su = o.angolo + Math.PI / 2;
      elenco.push({
        tipo: 'rotazione',
        base,
        punto: { x: base.x + d * Math.cos(su), y: base.y - d * Math.sin(su) },
      });
    }
  }
  return elenco;
}

/** The handle under screen point `s`, if any (the nearest one). */
export function manigliaSotto(o: Oggetto, camera: Camera, s: Vec2, spessore = 1): Maniglia | undefined {
  let migliore: Maniglia | undefined;
  let d = RAGGIO_PRESA_MANIGLIA;
  for (const m of maniglie(o, camera, spessore)) {
    const dm = Math.hypot(s.x - m.punto.x, s.y - m.punto.y);
    if (dm <= d) {
      migliore = m;
      d = dm;
    }
  }
  return migliore;
}

/** `q`, or a point `minimo` away from `fermo` if `q` is closer: the ends of a segment never meet. */
function lontanoDa(fermo: Vec2, q: Vec2, minimo: number): Vec2 {
  const d = Math.hypot(q.x - fermo.x, q.y - fermo.y);
  return d >= minimo ? { x: q.x, y: q.y } : { x: fermo.x + minimo, y: fermo.y };
}

/**
 * Moves a shape handle of `o` (an Immer draft) to world point `q`. Sizes never go below
 * `minimo` (a few pixels of the current zoom), so a shape can never collapse to nothing.
 */
export function spostaManiglia(o: Draft<Oggetto>, chiave: ChiaveManiglia, q: Vec2, minimo: number): void {
  const giu = (v: number) => Math.max(minimo, v);
  switch (o.tipo) {
    case 'blocco': {
      // symmetric about the centre: the opposite corner stays where it mirrors the dragged one
      const l = ruota({ x: q.x - o.posizione.x, y: q.y - o.posizione.y }, -o.angolo);
      o.larghezza = giu(2 * Math.abs(l.x));
      o.altezza = giu(2 * Math.abs(l.y));
      return;
    }
    case 'disco':
      o.raggio = giu(Math.hypot(q.x - o.posizione.x, q.y - o.posizione.y));
      return;
    case 'guida_circolare':
      o.raggio = giu(Math.hypot(q.x - o.centro.x, q.y - o.centro.y));
      return;
    case 'asta': {
      const asse = { x: Math.cos(o.angolo), y: Math.sin(o.angolo) };
      const proiezione = (q.x - o.posizione.x) * asse.x + (q.y - o.posizione.y) * asse.y;
      o.lunghezza = giu(2 * Math.abs(proiezione));
      return;
    }
    case 'piano_inclinato': {
      // the top vertex sets length, slope and which way the plane rises
      const dx = q.x - o.posizione.x;
      const dy = Math.max(0, q.y - o.posizione.y);
      o.verso = dx >= 0 ? 'destra' : 'sinistra';
      o.angolo = Math.min(ANGOLO_MAX, Math.max(ANGOLO_MIN, Math.atan2(dy, Math.abs(dx))));
      o.lunghezza = giu(Math.hypot(dx, dy));
      return;
    }
    case 'parete':
      o.altezza = giu(q.y - o.posizione.y);
      return;
    case 'segmento': {
      if (chiave === 'a') o.a = lontanoDa(o.b, q, minimo);
      else o.b = lontanoDa(o.a, q, minimo);
      return;
    }
    case 'freccia': {
      if (chiave === 'a') o.da = lontanoDa(o.a, q, minimo);
      else o.a = lontanoDa(o.da, q, minimo);
      return;
    }
    default:
  }
}
