// Shapes for the contact geometry (SPEC §7.7): of the bodies, of the fixed surfaces they can
// touch, and their bounding boxes. Shared by the assembly, the board's snapping and the carrying
// of bodies resting on what moves.
import type { Sagoma, SagomaCorpo } from '../collisioni/contatti';
import { antiorario, estremiAsta, rettangolo, verticiPiano, verticiPoligono } from '../geometria/sagome';
import type { Corpo } from '../modello/corpi';
import type { Oggetto } from '../modello/scena';
import type { Materiale, PianoInclinato } from '../modello/superfici';
import type { Vec2 } from '../modello/vettore';

/** Contact shape of a body. */
export function sagomaCorpo(c: Corpo): SagomaCorpo {
  switch (c.tipo) {
    case 'punto':
      return { tipo: 'cerchio', centro: c.posizione, raggio: c.raggioGrafico };
    case 'disco':
      return { tipo: 'cerchio', centro: c.posizione, raggio: c.raggio };
    case 'blocco':
      return { tipo: 'poligono', punti: rettangolo(c.posizione, c.larghezza, c.altezza, c.angolo) };
    case 'asta':
      return { tipo: 'poligono', punti: estremiAsta(c) };
    case 'poligono':
      return { tipo: 'poligono', punti: antiorario(verticiPoligono(c)) };
  }
}

export function centroPiano(p: PianoInclinato): Vec2 {
  const v = verticiPiano(p);
  return { x: (v[0].x + v[1].x + v[2].x) / 3, y: (v[0].y + v[1].y + v[2].y) / 3 };
}

/** Shapes of the fixed objects that bodies can touch, with their material. */
export function superfici(
  oggetti: readonly Oggetto[],
): { id: string; sagoma: Sagoma; materiale: Materiale }[] {
  const out: { id: string; sagoma: Sagoma; materiale: Materiale }[] = [];
  for (const o of oggetti) {
    switch (o.tipo) {
      case 'suolo':
        out.push({ id: o.id, sagoma: { tipo: 'semipiano', quota: o.quota }, materiale: o.materiale });
        break;
      case 'piano_inclinato':
        if (!o.cuneo)
          out.push({
            id: o.id,
            sagoma: { tipo: 'poligono', punti: antiorario(verticiPiano(o)) },
            materiale: o.materiale,
          });
        break;
      case 'parete': {
        const piede = o.posizione;
        const cima = { x: piede.x, y: piede.y + o.altezza };
        const [a, b] = o.lato === 'destra' ? [cima, piede] : [piede, cima];
        out.push({ id: o.id, sagoma: { tipo: 'lato', a, b }, materiale: o.materiale });
        break;
      }
      case 'segmento':
        out.push({ id: o.id, sagoma: { tipo: 'lato', a: o.a, b: o.b }, materiale: o.materiale });
        break;
      case 'guida_circolare':
        out.push({
          id: o.id,
          sagoma: {
            tipo: 'guida',
            centro: o.centro,
            raggio: o.raggio,
            inizio: o.inizio,
            fine: o.fine,
            interna: o.interna,
          },
          materiale: o.materiale,
        });
        break;
      default:
    }
  }
  return out;
}

/** Bounding box of a shape, or null for the unbounded ones (ground, guides handled exactly). */
export function riquadroSagoma(s: Sagoma): { min: Vec2; max: Vec2 } | null {
  switch (s.tipo) {
    case 'cerchio':
      return {
        min: { x: s.centro.x - s.raggio, y: s.centro.y - s.raggio },
        max: { x: s.centro.x + s.raggio, y: s.centro.y + s.raggio },
      };
    case 'poligono':
    case 'lato': {
      const punti = s.tipo === 'lato' ? [s.a, s.b] : s.punti;
      return {
        min: { x: Math.min(...punti.map((p) => p.x)), y: Math.min(...punti.map((p) => p.y)) },
        max: { x: Math.max(...punti.map((p) => p.x)), y: Math.max(...punti.map((p) => p.y)) },
      };
    }
    default:
      return null;
  }
}
