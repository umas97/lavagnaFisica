// Drawing geometry of the objects on the board (SPEC §6, §9.3): outlines in world coordinates,
// bounding boxes, hit testing and moves. This is geometry for drawing and picking only: the
// physics engine has its own, in src/fisica/.
import { indice, puntoAggancio } from '../fisica/geometria/agganci';
import { percorsoFune } from '../fisica/geometria/fune';
import { estremiAsta, rettangolo, verticiPiano, verticiPoligono } from '../fisica/geometria/sagome';
import type { Corpo } from '../fisica/modello/corpi';
import type { Oggetto } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import type { Riquadro } from './camera';
import { pxPerNewton } from './scale';

export { estremiAsta, verticiPiano };

/** Length of the arrow of an applied force when it is picked or drawn without a scale, CSS px. */
export const FRECCIA_FORZA_PX = 60;

/** Thickness drawn for a thin rod, CSS px (a rod has no width). */
export const SPESSORE_ASTA_PX = 6;

export type Forma =
  | { readonly tipo: 'cerchio'; readonly centro: Vec2; readonly raggio: number }
  | { readonly tipo: 'poligono'; readonly punti: readonly Vec2[] }
  | { readonly tipo: 'polilinea'; readonly punti: readonly Vec2[] }
  | {
      readonly tipo: 'arco';
      readonly centro: Vec2;
      readonly raggio: number;
      readonly inizio: number;
      readonly fine: number;
    }
  | { readonly tipo: 'orizzontale'; readonly quota: number };

const piu = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });

/** Rectangle drawn for a wall: thin, on the side opposite to the free face. */
export function rettangoloParete(o: Oggetto & { tipo: 'parete' }, spessore: number): Vec2[] {
  const s = o.lato === 'destra' ? -1 : 1;
  const p = o.posizione;
  return [
    p,
    { x: p.x + s * spessore, y: p.y },
    { x: p.x + s * spessore, y: p.y + o.altezza },
    { x: p.x, y: p.y + o.altezza },
  ];
}

function formeCollegamento(o: Oggetto, scala: number, oggetti: readonly Oggetto[]): Forma[] {
  const ix = indice(oggetti);
  switch (o.tipo) {
    case 'molla':
    case 'asta_rigida': {
      const a = puntoAggancio(ix, o.a);
      const b = puntoAggancio(ix, o.b);
      return a && b ? [{ tipo: 'polilinea', punti: [a, b] }] : [];
    }
    case 'carrucola': {
      const c = puntoAggancio(ix, o.centro);
      return c ? [{ tipo: 'cerchio', centro: c, raggio: o.raggio }] : [];
    }
    case 'fune': {
      const f = percorsoFune(o, ix);
      if (!f) return [];
      return [
        ...f.tratti.map((t): Forma => ({ tipo: 'polilinea', punti: [t.da, t.a] })),
        ...f.archi.map((a): Forma =>
          a.senso > 0
            ? {
                tipo: 'arco',
                centro: a.centro,
                raggio: a.raggio,
                inizio: a.inizio,
                fine: a.inizio + a.angolo,
              }
            : {
                tipo: 'arco',
                centro: a.centro,
                raggio: a.raggio,
                inizio: a.inizio - a.angolo,
                fine: a.inizio,
              },
        ),
      ];
    }
    case 'forza': {
      const c = ix.corpi.get(o.corpo);
      if (!c) return [];
      // where the arrow is drawn: in scale with the other forces, or a fixed length without one
      const pxN = pxPerNewton();
      const l = (pxN > 0 && o.modulo > 0 ? o.modulo * pxN : FRECCIA_FORZA_PX) / scala;
      return [
        {
          tipo: 'polilinea',
          punti: [
            c.posizione,
            { x: c.posizione.x + l * Math.cos(o.angolo), y: c.posizione.y + l * Math.sin(o.angolo) },
          ],
        },
      ];
    }
    default:
      return [];
  }
}

/**
 * The shapes an object is made of. Texts are measured on screen and are handled apart. Links
 * need the other objects (`oggetti`) to know where their bodies are; without them they have none.
 */
export function forme(o: Oggetto, scala: number, oggetti: readonly Oggetto[] = []): Forma[] {
  switch (o.tipo) {
    case 'punto':
      return [{ tipo: 'cerchio', centro: o.posizione, raggio: o.raggioGrafico }];
    case 'disco':
      return [{ tipo: 'cerchio', centro: o.posizione, raggio: o.raggio }];
    case 'blocco':
      return [{ tipo: 'poligono', punti: rettangolo(o.posizione, o.larghezza, o.altezza, o.angolo) }];
    case 'asta':
      return [
        { tipo: 'poligono', punti: rettangolo(o.posizione, o.lunghezza, SPESSORE_ASTA_PX / scala, o.angolo) },
      ];
    case 'poligono':
      return [{ tipo: 'poligono', punti: verticiPoligono(o) }];
    case 'suolo':
      return [{ tipo: 'orizzontale', quota: o.quota }];
    case 'piano_inclinato':
      return [{ tipo: 'poligono', punti: verticiPiano(o) }];
    case 'parete':
      return [{ tipo: 'poligono', punti: rettangoloParete(o, 8 / scala) }];
    case 'segmento':
      return [{ tipo: 'polilinea', punti: [o.a, o.b] }];
    case 'guida_circolare':
      return [{ tipo: 'arco', centro: o.centro, raggio: o.raggio, inizio: o.inizio, fine: o.fine }];
    case 'tratto':
      return [{ tipo: 'polilinea', punti: o.punti }];
    case 'freccia':
      return [{ tipo: 'polilinea', punti: [o.da, o.a] }];
    case 'testo':
      return [];
    default:
      return formeCollegamento(o, scala, oggetti);
  }
}

function distanzaSegmento(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function dentroPoligono(p: Vec2, punti: readonly Vec2[]): boolean {
  let dentro = false;
  for (let i = 0, j = punti.length - 1; i < punti.length; j = i++) {
    const a = punti[i]!;
    const b = punti[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

function distanzaPolilinea(p: Vec2, punti: readonly Vec2[], chiusa: boolean): number {
  if (punti.length === 1) return Math.hypot(p.x - punti[0]!.x, p.y - punti[0]!.y);
  let d = Infinity;
  const n = chiusa ? punti.length : punti.length - 1;
  for (let i = 0; i < n; i++) d = Math.min(d, distanzaSegmento(p, punti[i]!, punti[(i + 1) % punti.length]!));
  return d;
}

/** Normalised angle in [inizio, inizio + 2π). */
function nellArco(angolo: number, inizio: number, fine: number): boolean {
  const giro = 2 * Math.PI;
  if (fine - inizio >= giro - 1e-12) return true;
  const a = (((angolo - inizio) % giro) + giro) % giro;
  return a <= fine - inizio;
}

/** Distance from `p` to a shape, in metres; 0 inside filled shapes. */
export function distanzaForma(p: Vec2, f: Forma): number {
  switch (f.tipo) {
    case 'cerchio':
      return Math.max(0, Math.hypot(p.x - f.centro.x, p.y - f.centro.y) - f.raggio);
    case 'poligono':
      return dentroPoligono(p, f.punti) ? 0 : distanzaPolilinea(p, f.punti, true);
    case 'polilinea':
      return distanzaPolilinea(p, f.punti, false);
    case 'orizzontale':
      return p.y <= f.quota ? 0 : p.y - f.quota;
    case 'arco': {
      const angolo = Math.atan2(p.y - f.centro.y, p.x - f.centro.x);
      if (nellArco(angolo, f.inizio, f.fine)) {
        return Math.abs(Math.hypot(p.x - f.centro.x, p.y - f.centro.y) - f.raggio);
      }
      const estremo = (t: number) => ({
        x: f.centro.x + f.raggio * Math.cos(t),
        y: f.centro.y + f.raggio * Math.sin(t),
      });
      const a = estremo(f.inizio);
      const b = estremo(f.fine);
      return Math.min(Math.hypot(p.x - a.x, p.y - a.y), Math.hypot(p.x - b.x, p.y - b.y));
    }
  }
}

/** Approximate box of a text on screen, in CSS px from its anchor (top-left). */
export function misuraTesto(testo: string, dimensione: number): { w: number; h: number } {
  const righe = testo.split('\n');
  const lunga = Math.max(1, ...righe.map((r) => r.length));
  return { w: lunga * dimensione * 0.58, h: righe.length * dimensione * 1.3 };
}

/**
 * Distance from world point `p` to the object, in CSS px. The ground is infinite and its filled
 * half-plane would swallow every click below it: it is picked only near its line.
 */
export function distanzaPx(o: Oggetto, p: Vec2, scala: number, oggetti: readonly Oggetto[] = []): number {
  if (o.tipo === 'testo') {
    const { w, h } = misuraTesto(o.testo, o.dimensione);
    const dx = (p.x - o.posizione.x) * scala;
    const dy = (o.posizione.y - p.y) * scala;
    const fx = Math.max(0, -dx, dx - w);
    const fy = Math.max(0, -dy, dy - h);
    return Math.hypot(fx, fy);
  }
  if (o.tipo === 'suolo') return Math.abs(p.y - o.quota) * scala;
  let d = Infinity;
  for (const f of forme(o, scala, oggetti)) d = Math.min(d, distanzaForma(p, f));
  return d * scala;
}

/** A reference point of the object: what snaps to the grid and where the name label goes. */
export function puntoDiRiferimento(o: Oggetto, oggetti: readonly Oggetto[] = []): Vec2 {
  switch (o.tipo) {
    case 'molla':
    case 'asta_rigida':
    case 'fune':
      return puntoAggancio(indice(oggetti), o.a) ?? { x: 0, y: 0 };
    case 'carrucola':
      return puntoAggancio(indice(oggetti), o.centro) ?? { x: 0, y: 0 };
    case 'forza':
      return indice(oggetti).corpi.get(o.corpo)?.posizione ?? { x: 0, y: 0 };
    case 'suolo':
      return { x: 0, y: o.quota };
    case 'segmento':
      return o.a;
    case 'guida_circolare':
      return o.centro;
    case 'tratto':
      return o.punti[0] ?? { x: 0, y: 0 };
    case 'freccia':
      return o.da;
    default:
      return o.posizione;
  }
}

function riquadroPunti(punti: readonly Vec2[]): Riquadro | null {
  if (punti.length === 0) return null;
  let min = { ...punti[0]! };
  let max = { ...punti[0]! };
  for (const q of punti) {
    min = { x: Math.min(min.x, q.x), y: Math.min(min.y, q.y) };
    max = { x: Math.max(max.x, q.x), y: Math.max(max.y, q.y) };
  }
  return { min, max };
}

/** World bounding box (texts and the infinite ground give only what is finite of them). */
export function riquadro(o: Oggetto, scala: number, oggetti: readonly Oggetto[] = []): Riquadro | null {
  if (o.tipo === 'testo') {
    const { w, h } = misuraTesto(o.testo, o.dimensione);
    return {
      min: { x: o.posizione.x, y: o.posizione.y - h / scala },
      max: { x: o.posizione.x + w / scala, y: o.posizione.y },
    };
  }
  if (o.tipo === 'suolo') return null;
  const punti: Vec2[] = [];
  for (const f of forme(o, scala, oggetti)) {
    if (f.tipo === 'cerchio' || f.tipo === 'arco') {
      punti.push(
        { x: f.centro.x - f.raggio, y: f.centro.y - f.raggio },
        { x: f.centro.x + f.raggio, y: f.centro.y + f.raggio },
      );
    } else if (f.tipo !== 'orizzontale') {
      punti.push(...f.punti);
    }
  }
  return riquadroPunti(punti);
}

export function unisciRiquadri(riquadri: readonly (Riquadro | null)[]): Riquadro | null {
  const validi = riquadri.filter((r): r is Riquadro => r !== null);
  return riquadroPunti(validi.flatMap((r) => [r.min, r.max]));
}

/** Whether the object lies entirely inside `r` (rectangle selection). */
export function dentroRiquadro(
  o: Oggetto,
  r: Riquadro,
  scala: number,
  oggetti: readonly Oggetto[] = [],
): boolean {
  if (o.tipo === 'suolo') return o.quota >= r.min.y && o.quota <= r.max.y;
  const b = riquadro(o, scala, oggetti);
  return b !== null && b.min.x >= r.min.x && b.min.y >= r.min.y && b.max.x <= r.max.x && b.max.y <= r.max.y;
}

/**
 * Moves an object (in an Immer draft or a fresh copy) by `d`. Links move their ends fixed in the
 * world; the ends on bodies follow the bodies.
 */
export function trasla(o: Oggetto, d: Vec2): void {
  const mondo = (a: { corpo: string | null; punto: Vec2 }) => {
    if (a.corpo === null) a.punto = piu(a.punto, d);
  };
  switch (o.tipo) {
    case 'molla':
    case 'asta_rigida':
    case 'fune':
      mondo(o.a);
      mondo(o.b);
      return;
    case 'carrucola':
      mondo(o.centro);
      return;
    case 'forza':
      return;
    case 'suolo':
      o.quota += d.y;
      return;
    case 'segmento':
      o.a = piu(o.a, d);
      o.b = piu(o.b, d);
      return;
    case 'guida_circolare':
      o.centro = piu(o.centro, d);
      return;
    case 'tratto':
      o.punti = o.punti.map((q) => piu(q, d));
      return;
    case 'freccia':
      o.da = piu(o.da, d);
      o.a = piu(o.a, d);
      return;
    default:
      o.posizione = piu(o.posizione, d);
  }
}

/** Objects that have a rotation handle (bodies with an orientation). */
export function eRuotabile(o: Oggetto): o is Corpo & { tipo: 'blocco' | 'asta' | 'poligono' } {
  return o.tipo === 'blocco' || o.tipo === 'asta' || o.tipo === 'poligono';
}
