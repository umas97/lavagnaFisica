// Contact geometry (SPEC §7.7), behind this adapter only. PROVISIONAL: our own SAT code, as
// recommended by docs/collisioni.md, waiting for the teacher's confirmation.
//
// Phase 2 needs one contact per pair (bodies translate only, rotation locked): the normal and the
// gap. A positive gap means apart, zero touching, negative overlapping. The normal acts on body A
// and points away from B, so the contact force on A is λ·n with λ ≥ 0.
import type { Vec2 } from '../modello/vettore';

export type Sagoma =
  /** Convex polygon, counter-clockwise (2 points: a thin rod). */
  | { readonly tipo: 'poligono'; readonly punti: readonly Vec2[] }
  | { readonly tipo: 'cerchio'; readonly centro: Vec2; readonly raggio: number }
  /** The ground: solid below `quota`. */
  | { readonly tipo: 'semipiano'; readonly quota: number }
  /** One-sided segment: bodies rest on the left of a → b. */
  | { readonly tipo: 'lato'; readonly a: Vec2; readonly b: Vec2 }
  /** Circular guide: bodies run inside (`interna`) or outside the circle, on the arc only. */
  | {
      readonly tipo: 'guida';
      readonly centro: Vec2;
      readonly raggio: number;
      readonly inizio: number;
      readonly fine: number;
      readonly interna: boolean;
    };

export type SagomaCorpo = Extract<Sagoma, { tipo: 'poligono' | 'cerchio' }>;

export interface GeometriaContatto {
  readonly gap: number;
  /** Unit normal on A, pointing away from B. */
  readonly normale: Vec2;
  /** A point of contact (on A's side), for drawing. */
  readonly punto: Vec2;
  /**
   * The normal turns as the bodies move (circle against a circle, a vertex or a guide): the gap
   * is ±(|PA − PB| − const) with `d` = |PA − PB|. Needed for the centripetal term J̇q̇.
   */
  readonly radiale: { readonly d: number; readonly segno: 1 | -1 } | null;
}

const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
const len = (a: Vec2): number => Math.hypot(a.x, a.y);
const unit = (a: Vec2): Vec2 => {
  const l = len(a);
  return l === 0 ? { x: 0, y: 1 } : { x: a.x / l, y: a.y / l };
};

/** Outward unit normals of a ccw polygon's edges (a 2-point polygon has the two sides). */
function normali(p: readonly Vec2[]): { n: Vec2; a: Vec2 }[] {
  const out: { n: Vec2; a: Vec2 }[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const e = sub(b, a);
    if (len(e) === 0) continue;
    out.push({ n: unit({ x: e.y, y: -e.x }), a });
  }
  return out;
}

function minimo(p: readonly Vec2[], n: Vec2, rif: Vec2): { valore: number; punto: Vec2 } {
  let valore = Infinity;
  let punto = p[0]!;
  for (const v of p) {
    const s = dot(n, sub(v, rif));
    if (s < valore) {
      valore = s;
      punto = v;
    }
  }
  return { valore, punto };
}

/** Polygon A against polygon B by separating axes; B's faces win ties (stable on surfaces). */
function poligoni(a: readonly Vec2[], b: readonly Vec2[]): GeometriaContatto {
  let migliore: GeometriaContatto | null = null;
  const scala = Math.max(...[...a, ...b].map((v) => Math.abs(v.x) + Math.abs(v.y)), 1e-300);
  for (const f of normali(b)) {
    const m = minimo(a, f.n, f.a);
    if (!migliore || m.valore > migliore.gap + 1e-12 * scala) {
      migliore = { gap: m.valore, normale: f.n, punto: m.punto, radiale: null };
    }
  }
  for (const f of normali(a)) {
    const m = minimo(b, f.n, f.a);
    if (!migliore || m.valore > migliore.gap + 1e-9 * scala) {
      migliore = { gap: m.valore, normale: { x: -f.n.x, y: -f.n.y }, punto: m.punto, radiale: null };
    }
  }
  return migliore ?? { gap: Infinity, normale: { x: 0, y: 1 }, punto: a[0]!, radiale: null };
}

/** Nearest point of a polygon's boundary to `c`, and whether it is a vertex. */
function piuVicino(p: readonly Vec2[], c: Vec2): { q: Vec2; vertice: boolean } {
  let best = { q: p[0]!, vertice: true };
  let dmin = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const e = sub(b, a);
    const l2 = dot(e, e);
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(c, a), e) / l2));
    const q = { x: a.x + t * e.x, y: a.y + t * e.y };
    const d = len(sub(c, q));
    if (d < dmin) {
      dmin = d;
      best = { q, vertice: t === 0 || t === 1 };
    }
  }
  return best;
}

function dentro(p: readonly Vec2[], c: Vec2): boolean {
  if (p.length < 3) return false;
  return normali(p).every((f) => dot(f.n, sub(c, f.a)) <= 0);
}

/** Circle (as A, or as B with `inverti`) against a polygon. */
function cerchioPoligono(c: Vec2, r: number, p: readonly Vec2[], inverti: boolean): GeometriaContatto {
  let g: GeometriaContatto;
  if (dentro(p, c)) {
    let best = { gap: -Infinity, n: { x: 0, y: 1 } };
    for (const f of normali(p)) {
      const s = dot(f.n, sub(c, f.a)) - r;
      if (s > best.gap) best = { gap: s, n: f.n };
    }
    g = { gap: best.gap, normale: best.n, punto: c, radiale: null };
  } else {
    const { q, vertice } = piuVicino(p, c);
    const d = len(sub(c, q));
    g = { gap: d - r, normale: unit(sub(c, q)), punto: q, radiale: vertice ? { d, segno: 1 } : null };
  }
  return inverti ? { ...g, normale: { x: -g.normale.x, y: -g.normale.y } } : g;
}

function nellArco(angolo: number, inizio: number, fine: number): boolean {
  const giro = 2 * Math.PI;
  if (fine - inizio >= giro - 1e-12) return true;
  const a = (((angolo - inizio) % giro) + giro) % giro;
  return a <= fine - inizio + 1e-12;
}

/**
 * Contact geometry between body A and object B, or null when B cannot touch A here (beyond the
 * ends of a one-sided segment, off the arc of a guide).
 */
export function contatto(a: SagomaCorpo, b: Sagoma): GeometriaContatto | null {
  switch (b.tipo) {
    case 'semipiano': {
      const n = { x: 0, y: 1 };
      if (a.tipo === 'cerchio') {
        return { gap: a.centro.y - a.raggio - b.quota, normale: n, punto: a.centro, radiale: null };
      }
      const m = minimo(a.punti, n, { x: 0, y: b.quota });
      return { gap: m.valore, normale: n, punto: m.punto, radiale: null };
    }
    case 'lato': {
      const e = sub(b.b, b.a);
      const l = len(e);
      const u = { x: e.x / l, y: e.y / l };
      const n = { x: -u.y, y: u.x };
      const punti = a.tipo === 'cerchio' ? [a.centro] : a.punti;
      const lungo = punti.map((v) => dot(sub(v, b.a), u));
      // the body must face the segment within its extent, and be on its free side
      if (Math.max(...lungo) <= 0 || Math.min(...lungo) >= l) return null;
      const m = minimo(punti, n, b.a);
      const gap = m.valore - (a.tipo === 'cerchio' ? a.raggio : 0);
      const lontano = Math.max(...punti.map((v) => dot(sub(v, b.a), n)));
      if (lontano <= 0) return null;
      return { gap, normale: n, punto: m.punto, radiale: null };
    }
    case 'guida': {
      const verso = b.interna ? -1 : 1;
      let rif: Vec2;
      let r = 0;
      if (a.tipo === 'cerchio') {
        rif = a.centro;
        r = a.raggio;
      } else {
        // the vertex that reaches furthest towards the guide
        rif = a.punti.reduce((best, v) =>
          verso * len(sub(v, b.centro)) < verso * len(sub(best, b.centro)) ? v : best,
        );
      }
      const d = len(sub(rif, b.centro));
      if (!nellArco(Math.atan2(rif.y - b.centro.y, rif.x - b.centro.x), b.inizio, b.fine)) return null;
      const radiale = unit(sub(rif, b.centro));
      const gap = b.interna ? b.raggio - d - r : d - b.raggio - r;
      const normale = b.interna ? { x: -radiale.x, y: -radiale.y } : radiale;
      return { gap, normale, punto: rif, radiale: { d, segno: b.interna ? -1 : 1 } };
    }
    case 'cerchio': {
      if (a.tipo === 'cerchio') {
        const d = len(sub(a.centro, b.centro));
        return {
          gap: d - a.raggio - b.raggio,
          normale: unit(sub(a.centro, b.centro)),
          punto: a.centro,
          radiale: { d, segno: 1 },
        };
      }
      return cerchioPoligono(b.centro, b.raggio, a.punti, true);
    }
    case 'poligono':
      return a.tipo === 'cerchio'
        ? cerchioPoligono(a.centro, a.raggio, b.punti, false)
        : poligoni(a.punti, b.punti);
  }
}
