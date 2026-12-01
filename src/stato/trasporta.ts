// Bodies resting on something follow it (STATO.md decision 45). When an edit changes the shape
// or the place of a surface, a movable wedge or a body, whatever was resting on it before the
// edit (and was not itself edited) is carried along: same fraction along the face it touches,
// same distance from it, turned with it. Change the angle of an inclined plane and the block on it
// stays on the slope; drag the wedge and the block rides it. "Resting" is the solver's own
// "in contact", so nothing new goes in the file: the system is what touches.
//
// Bodies resting on bodies (and on movable wedges) are carried only when they lie on top of them:
// a block beside another is not dragged along with it. What is carried carries in turn, so a
// stack on a wedge moves as one.
import { current, type Draft } from 'immer';
import { contatto, type Sagoma } from '../fisica/collisioni/contatti';
import type { Corpo } from '../fisica/modello/corpi';
import { isCorpo, type Oggetto, type Scena } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import {
  antiorario,
  estremiAsta,
  rettangolo,
  verticiPiano,
  verticiPoligono,
} from '../fisica/geometria/sagome';
import { sagomaCorpo, superfici } from '../fisica/sistema/assembla';

/** Contact within this fraction of the body's size counts as resting. */
const TOLLERANZA = 1e-6;
/** A body lies on top of another when the contact normal points up at least this much. */
const SOPRA = 1e-6;

/**
 * The outline that a resting body follows, with its points in a fixed order that keeps its
 * meaning when the object changes (the plane's foot is always the first point, also when it is
 * mirrored), so the same face can be found again after the edit.
 */
type Forma =
  /** Closed outline (≥ 3 points): faces with outward normals. */
  | { readonly tipo: 'chiusa'; readonly punti: readonly Vec2[] }
  /** One segment: a rod (both sides) or a one-sided surface (bodies on the left of a → b). */
  | { readonly tipo: 'segmento'; readonly a: Vec2; readonly b: Vec2; readonly unLato: boolean }
  | { readonly tipo: 'suolo'; readonly quota: number }
  | { readonly tipo: 'cerchio'; readonly centro: Vec2; readonly raggio: number };

interface Appoggio {
  readonly forma: Forma;
  /** For the contact test: exactly what the solver uses. */
  readonly sagoma: Sagoma;
  /** A body or a movable wedge: only what lies on top of it is carried. */
  readonly mobile: boolean;
}

function appoggio(o: Oggetto): Appoggio | null {
  if (isCorpo(o)) {
    const sagoma = sagomaCorpo(o);
    switch (o.tipo) {
      case 'punto':
      case 'disco':
        return {
          forma: {
            tipo: 'cerchio',
            centro: o.posizione,
            raggio: sagoma.tipo === 'cerchio' ? sagoma.raggio : 0,
          },
          sagoma,
          mobile: true,
        };
      case 'blocco':
        return {
          forma: { tipo: 'chiusa', punti: rettangolo(o.posizione, o.larghezza, o.altezza, o.angolo) },
          sagoma,
          mobile: true,
        };
      case 'poligono':
        return { forma: { tipo: 'chiusa', punti: verticiPoligono(o) }, sagoma, mobile: true };
      case 'asta': {
        const [a, b] = estremiAsta(o);
        return { forma: { tipo: 'segmento', a, b, unLato: false }, sagoma, mobile: true };
      }
    }
  }
  if (o.tipo === 'piano_inclinato') {
    const punti = verticiPiano(o);
    return {
      forma: { tipo: 'chiusa', punti },
      sagoma: { tipo: 'poligono', punti: antiorario(punti) },
      mobile: o.cuneo !== null,
    };
  }
  const s = superfici([o])[0]?.sagoma;
  if (!s) return null;
  switch (s.tipo) {
    case 'semipiano':
      return { forma: { tipo: 'suolo', quota: s.quota }, sagoma: s, mobile: false };
    case 'lato':
      return { forma: { tipo: 'segmento', a: s.a, b: s.b, unLato: true }, sagoma: s, mobile: false };
    case 'guida':
      return { forma: { tipo: 'cerchio', centro: s.centro, raggio: s.raggio }, sagoma: s, mobile: false };
    default:
      return null;
  }
}

const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
const sinistra = (t: Vec2): Vec2 => ({ x: -t.y, y: t.x });

/** A face as a frame: origin, unit direction, length, unit normal on the body's side. */
interface Faccia {
  readonly a: Vec2;
  readonly t: Vec2;
  readonly l: number;
  readonly n: Vec2;
}

function faccia(a: Vec2, b: Vec2, n: (t: Vec2) => Vec2): Faccia | null {
  const e = sub(b, a);
  const l = Math.hypot(e.x, e.y);
  if (l === 0) return null;
  const t = { x: e.x / l, y: e.y / l };
  return { a, t, l, n: n(t) };
}

/** Face `k` of a closed outline, with its outward normal (away from the centroid). */
function facciaChiusa(punti: readonly Vec2[], k: number): Faccia | null {
  const c = punti.reduce((s, p) => ({ x: s.x + p.x / punti.length, y: s.y + p.y / punti.length }), {
    x: 0,
    y: 0,
  });
  const a = punti[k]!;
  return faccia(a, punti[(k + 1) % punti.length]!, (t) => {
    const n = sinistra(t);
    return dot(n, sub(c, a)) > 0 ? { x: -n.x, y: -n.y } : n;
  });
}

function distanzaSegmento(p: Vec2, a: Vec2, b: Vec2): number {
  const e = sub(b, a);
  const l2 = dot(e, e);
  const u = l2 === 0 ? 0 : Math.min(1, Math.max(0, dot(sub(p, a), e) / l2));
  return Math.hypot(p.x - a.x - u * e.x, p.y - a.y - u * e.y);
}

/** The body's place relative to a face, and back. */
function suFaccia(prima: Faccia, dopo: Faccia, p: Vec2): { posizione: Vec2; rotazione: number } {
  const d = sub(p, prima.a);
  const u = dot(d, prima.t) / prima.l;
  const v = dot(d, prima.n);
  return {
    posizione: {
      x: dopo.a.x + u * dopo.l * dopo.t.x + v * dopo.n.x,
      y: dopo.a.y + u * dopo.l * dopo.t.y + v * dopo.n.y,
    },
    rotazione: Math.atan2(dopo.t.y, dopo.t.x) - Math.atan2(prima.t.y, prima.t.x),
  };
}

/**
 * Where a body centred in `p`, touching the old shape at `punto`, goes when the shape becomes
 * `dopo`; null if the two shapes cannot be matched face by face.
 */
function porta(
  prima: Forma,
  dopo: Forma,
  p: Vec2,
  punto: Vec2,
): { posizione: Vec2; rotazione: number } | null {
  if (prima.tipo === 'suolo' && dopo.tipo === 'suolo')
    return { posizione: { x: p.x, y: p.y + dopo.quota - prima.quota }, rotazione: 0 };
  if (prima.tipo === 'cerchio' && dopo.tipo === 'cerchio') {
    const d = sub(p, prima.centro);
    const r = Math.hypot(d.x, d.y);
    if (r === 0) return { posizione: dopo.centro, rotazione: 0 };
    // same distance from the rim, same direction from the centre
    const k = (r + dopo.raggio - prima.raggio) / r;
    return { posizione: { x: dopo.centro.x + k * d.x, y: dopo.centro.y + k * d.y }, rotazione: 0 };
  }
  if (prima.tipo === 'segmento' && dopo.tipo === 'segmento') {
    // a one-sided surface holds bodies on its left; a rod on whichever side they are
    const lato = prima.unLato || dot(sub(p, prima.a), sinistra(sub(prima.b, prima.a))) >= 0 ? 1 : -1;
    const n = (t: Vec2) => ({ x: -t.y * lato, y: t.x * lato });
    const f0 = faccia(prima.a, prima.b, n);
    const f1 = faccia(dopo.a, dopo.b, n);
    return f0 && f1 ? suFaccia(f0, f1, p) : null;
  }
  if (prima.tipo === 'chiusa' && dopo.tipo === 'chiusa' && prima.punti.length === dopo.punti.length) {
    // the face it touches: the one nearest to the point of contact
    let k = 0;
    let migliore = Infinity;
    for (let i = 0; i < prima.punti.length; i++) {
      const d = distanzaSegmento(punto, prima.punti[i]!, prima.punti[(i + 1) % prima.punti.length]!);
      if (d < migliore) {
        migliore = d;
        k = i;
      }
    }
    const f0 = facciaChiusa(prima.punti, k);
    const f1 = facciaChiusa(dopo.punti, k);
    return f0 && f1 ? suFaccia(f0, f1, p) : null;
  }
  return null;
}

/** Typical size of a body, for the contact tolerance. */
function dimensione(s: Sagoma, centro: Vec2): number {
  if (s.tipo === 'cerchio') return 2 * s.raggio;
  if (s.tipo !== 'poligono') return 1;
  return 2 * Math.max(...s.punti.map((q) => Math.hypot(q.x - centro.x, q.y - centro.y)));
}

/**
 * Carries along whatever rested on the objects that the edit in `bozza` changed. `prima` is the
 * scene before the edit. Bodies the edit touched itself, and fixed bodies, stay where they are.
 */
export function trasporta(prima: Scena, bozza: Draft<Scena>): void {
  // `current` hands back the very same objects for what the edit did not touch
  const dopo = current(bozza).oggetti as readonly Oggetto[];
  const vecchi = new Map(prima.oggetti.map((o) => [o.id, o]));
  const immutati = new Set(dopo.filter((o) => vecchi.get(o.id) === o).map((o) => o.id));

  type Cambio = { readonly id: string; readonly prima: Appoggio; readonly dopo: Appoggio };
  const coda: Cambio[] = [];
  for (const o of dopo) {
    const v = vecchi.get(o.id);
    if (!v || v === o) continue;
    const a0 = appoggio(v);
    const a1 = appoggio(o);
    if (a0 && a1 && JSON.stringify(a0.forma) !== JSON.stringify(a1.forma))
      coda.push({ id: o.id, prima: a0, dopo: a1 });
  }
  if (coda.length === 0) return;

  const candidati = prima.oggetti.filter((o): o is Corpo => isCorpo(o) && !o.fisso && immutati.has(o.id));
  const portati = new Set<string>();
  while (coda.length > 0) {
    const cambio = coda.shift()!;
    for (const c of candidati) {
      if (portati.has(c.id) || c.id === cambio.id) continue;
      const sagoma = sagomaCorpo(c);
      const g = contatto(sagoma, cambio.prima.sagoma);
      if (!g || g.gap > TOLLERANZA * dimensione(sagoma, c.posizione)) continue;
      if (cambio.prima.mobile && g.normale.y <= SOPRA) continue;
      const nuovo = porta(cambio.prima.forma, cambio.dopo.forma, c.posizione, g.punto);
      if (!nuovo) continue;
      const b = bozza.oggetti.find((x) => x.id === c.id);
      if (!b || !isCorpo(b as Oggetto)) continue;
      const corpo = b as Draft<Corpo>;
      corpo.posizione = nuovo.posizione;
      if (nuovo.rotazione !== 0) {
        const angolo = c.angolo + nuovo.rotazione;
        corpo.angolo = Math.atan2(Math.sin(angolo), Math.cos(angolo));
      }
      portati.add(c.id);
      // what rested on it follows in turn
      const a0 = appoggio(c);
      const a1 = appoggio({ ...c, posizione: corpo.posizione, angolo: corpo.angolo } as Corpo);
      if (a0 && a1) coda.push({ id: c.id, prima: a0, dopo: a1 });
    }
  }
}
