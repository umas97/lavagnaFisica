// Snapping to surfaces (SPEC §9.3): a body let go near a surface (or another body) rests on it,
// and a block near an inclined plane turns to lie flat on it. Without this a block drawn a
// millimetre above the plane would be, for the solver, in free fall. Uses the solver's own
// contact geometry, so "resting" here is exactly "in contact" there.
import { contatto, type Sagoma } from '../fisica/collisioni/contatti';
import type { Corpo } from '../fisica/modello/corpi';
import { isCorpo, type Oggetto } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { antiorario, verticiPiano } from '../fisica/geometria/sagome';
import { sagomaCorpo, superfici } from '../fisica/sistema/assembla';

/** Within this distance (CSS px) a body snaps onto a surface. */
export const SOGLIA_AGGANCIO_PX = 14;
/** A block turns to lie flat only if it is already within this angle of the face. */
const ROTAZIONE_MAX = (35 * Math.PI) / 180;

export interface Aggancio {
  readonly posizione: Vec2;
  readonly angolo: number;
  /** The surface or body it rests on (for the snapping guide). */
  readonly su: string;
}

/** What else a body can rest on: the surfaces, and the bodies not being moved. */
function appoggi(
  oggetti: readonly Oggetto[],
  escludi: ReadonlySet<string>,
): { id: string; sagoma: Sagoma }[] {
  const out: { id: string; sagoma: Sagoma }[] = superfici(oggetti).filter((s) => !escludi.has(s.id));
  for (const o of oggetti) {
    if (escludi.has(o.id)) continue;
    if (isCorpo(o)) out.push({ id: o.id, sagoma: sagomaCorpo(o) });
    else if (o.tipo === 'piano_inclinato' && o.cuneo)
      out.push({ id: o.id, sagoma: { tipo: 'poligono', punti: antiorario(verticiPiano(o)) } });
  }
  return out;
}

/** The angle nearest to `angolo` that turns a face of the body against the normal `n`. */
function angoloAllineato(angolo: number, n: Vec2): number {
  const base = Math.atan2(n.y, n.x) - Math.PI / 2;
  const quarto = Math.PI / 2;
  const k = Math.round((angolo - base) / quarto);
  return base + k * quarto;
}

/**
 * Where body `c` (already at its proposed position) should go to rest on the nearest support
 * within `soglia` (world units) or overlapping it, or null if none is that close.
 */
export function agganciaCorpo(
  c: Corpo,
  oggetti: readonly Oggetto[],
  soglia: number,
  escludi: ReadonlySet<string>,
): Aggancio | null {
  let migliore: Aggancio | null = null;
  let distanza = Infinity;
  for (const a of appoggi(oggetti, escludi)) {
    let corpo = c;
    let g = contatto(sagomaCorpo(corpo), a.sagoma);
    // near the surface, or inside it (a block dropped into the plane comes out onto its face)
    if (!g || g.gap > soglia) continue;
    if (corpo.tipo === 'blocco' || corpo.tipo === 'poligono') {
      const angolo = angoloAllineato(corpo.angolo, g.normale);
      const diff = Math.abs(Math.atan2(Math.sin(angolo - corpo.angolo), Math.cos(angolo - corpo.angolo)));
      if (diff > 1e-12 && diff <= ROTAZIONE_MAX) {
        corpo = { ...corpo, angolo };
        g = contatto(sagomaCorpo(corpo), a.sagoma);
        if (!g) continue;
      }
    }
    if (Math.abs(g.gap) < distanza) {
      distanza = Math.abs(g.gap);
      migliore = {
        posizione: { x: corpo.posizione.x - g.gap * g.normale.x, y: corpo.posizione.y - g.gap * g.normale.y },
        angolo: corpo.angolo,
        su: a.id,
      };
    }
  }
  return migliore;
}
