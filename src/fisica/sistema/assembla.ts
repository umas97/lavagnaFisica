// From a Scene to the equations of the instantaneous problem (SPEC §7.1). Phase 2: every body
// translates only (x, y); rotation arrives with Phase 4. Fixed bodies and surfaces have no
// degrees of freedom. A movable wedge (inclined plane with a `cuneo`) is a body like the others.
import { contatto, type Sagoma, type SagomaCorpo } from '../collisioni/contatti';
import { indice, puntoAggancio } from '../geometria/agganci';
import { percorsoFune } from '../geometria/fune';
import { antiorario, verticiPiano } from '../geometria/sagome';
import { isCorpo, type Scena } from '../modello/scena';
import { forzaAttiva } from '../modello/collegamenti';
import type { Materiale } from '../modello/superfici';
import type { Vec2 } from '../modello/vettore';
import type { Vincolo } from '../solutore/istantaneo';
import { centroPiano, riquadroSagoma, sagomaCorpo, superfici } from './forme';

export { centroPiano, sagomaCorpo, superfici } from './forme';

/** Something with degrees of freedom: a body, or a movable wedge. */
export interface Mobile {
  readonly id: string;
  readonly massa: number;
  readonly posizione: Vec2;
  readonly velocita: Vec2;
  /** Index of its x degree of freedom (y is the next), or −1 if it is fixed. */
  readonly dof: number;
  readonly sagoma: SagomaCorpo;
}

/** What a constraint is, to turn its multiplier back into forces on bodies. */
export type Origine =
  | {
      readonly tipo: 'contatto';
      readonly a: string;
      /** The other body, or null for a surface. */
      readonly b: string | null;
      /** Id of the other object (surface or body). */
      readonly altro: string;
      readonly normale: Vec2;
      readonly tangente: Vec2;
      /** Coefficient of restitution of the pair (SPEC §7.5). */
      readonly restituzione: number;
      /** Friction coefficient for impulses (the kinetic one; 0 if smooth). */
      readonly mu: number;
    }
  | {
      readonly tipo: 'fune';
      readonly id: string;
      /** For each free segment: unit direction and the bodies at its ends (null = world). */
      readonly tratti: readonly { u: Vec2; da: string | null; a: string | null }[];
    }
  | {
      readonly tipo: 'asta';
      readonly id: string;
      readonly u: Vec2;
      readonly a: string | null;
      readonly b: string | null;
    };

export interface ForzaAttiva {
  readonly tipo: 'peso' | 'elastica' | 'applicata' | 'attrito_dinamico' | 'resistenza';
  readonly corpo: string;
  readonly origine: string | null;
  readonly vettore: Vec2;
}

export interface Sistema {
  readonly mobili: readonly Mobile[];
  readonly perId: ReadonlyMap<string, Mobile>;
  readonly n: number;
  readonly massaInversa: number[];
  readonly forze: number[];
  readonly forzeAttive: readonly ForzaAttiva[];
  readonly vincoli: readonly Vincolo[];
  readonly origini: readonly Origine[];
  /**
   * Position error of each constraint, with the sign of its row: contact gap, rope L0 − L(path),
   * rod |pb − pa| − L. Zero when satisfied; a unilateral one is satisfied while ≥ 0.
   */
  readonly scarti: readonly number[];
  /** A stable name for each constraint ("c:A|o3", "f:o7", "a:o9"), to follow it across instants. */
  readonly chiavi: readonly string[];
  readonly scalaForza: number;
  readonly scalaAccelerazione: number;
  readonly scalaLunghezza: number;
  /** Ropes whose ends are farther apart than their length, slack ropes, impossible geometry. */
  readonly problemi: readonly {
    tipo: 'fune_troppo_corta' | 'fune_allentata' | 'geometria_impossibile' | 'compenetrazione';
    oggetti: string[];
  }[];
}

const LISCIO: Materiale = { muStatico: 0, muDinamico: 0, liscia: true };

const coppia = (scena: Scena, a: string, b: string) =>
  scena.coppie?.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));

/** Friction of a pair: set by hand, else the surface's, else smooth between two bodies. */
function materialeCoppia(scena: Scena, a: string, b: string, diRiserva: Materiale | null): Materiale {
  return coppia(scena, a, b)?.materiale ?? diRiserva ?? LISCIO;
}

/** What only a simulation knows: the time, and the velocity of the movable wedges. */
export interface Istante {
  /** Simulated time, s (step forces act in their window). Statics is t = 0. */
  readonly t: number;
  readonly velocitaCunei?: ReadonlyMap<string, Vec2>;
  /**
   * During a simulation a rope a little longer than its length is a constraint to project back
   * (after a step), not a scene built wrong.
   */
  readonly simulazione?: boolean;
  /**
   * Keys of the ropes and contacts active at the start of a step, while it is projected: a hair
   * of slack or of parting speed in them is the integrator's error on a curved path (~h³), not a
   * rope going slack or bodies coming apart, which the solver's modes show.
   */
  readonly tenuti?: ReadonlySet<string>;
}

export function assembla(scena: Scena, istante: Istante = { t: 0 }): Sistema {
  const { oggetti, parametri } = scena;
  const mobili: Mobile[] = [];
  let n = 0;
  const materialeMobile = new Map<string, Materiale>();
  for (const o of oggetti) {
    if (isCorpo(o)) {
      mobili.push({
        id: o.id,
        massa: o.massa,
        posizione: o.posizione,
        velocita: o.velocita,
        dof: o.fisso ? -1 : n,
        sagoma: sagomaCorpo(o),
      });
      if (!o.fisso) n += 2;
    } else if (o.tipo === 'piano_inclinato' && o.cuneo) {
      mobili.push({
        id: o.id,
        massa: o.cuneo.massa,
        posizione: centroPiano(o),
        velocita: istante.velocitaCunei?.get(o.id) ?? { x: 0, y: 0 },
        dof: n,
        sagoma: { tipo: 'poligono', punti: antiorario(verticiPiano(o)) },
      });
      materialeMobile.set(o.id, o.materiale);
      n += 2;
    }
  }
  const perId = new Map(mobili.map((m) => [m.id, m]));
  const massaInversa = new Array<number>(n).fill(0);
  const forze = new Array<number>(n).fill(0);
  const forzeAttive: ForzaAttiva[] = [];
  const vincoli: Vincolo[] = [];
  const origini: Origine[] = [];
  const scarti: number[] = [];
  const chiavi: string[] = [];
  const problemi: Sistema['problemi'][number][] = [];
  const aggiungiForza = (f: ForzaAttiva) => {
    forzeAttive.push(f);
    const m = perId.get(f.corpo);
    if (m && m.dof >= 0) {
      forze[m.dof]! += f.vettore.x;
      forze[m.dof + 1]! += f.vettore.y;
    }
  };
  const vel = (id: string | null): Vec2 => (id && perId.get(id)?.velocita) || { x: 0, y: 0 };
  const riga = () => new Array<number>(n).fill(0);
  const metti = (r: number[], id: string | null, v: Vec2, k = 1) => {
    const m = id ? perId.get(id) : undefined;
    if (!m || m.dof < 0) return;
    r[m.dof]! += k * v.x;
    r[m.dof + 1]! += k * v.y;
  };

  // scales: the typical size of the bodies, and the typical force
  const dimensioni = mobili.map((m) =>
    m.sagoma.tipo === 'cerchio'
      ? 2 * m.sagoma.raggio
      : Math.max(...m.sagoma.punti.map((p) => Math.hypot(p.x - m.posizione.x, p.y - m.posizione.y))) * 2,
  );
  const scalaLunghezza = Math.max(1e-12, ...dimensioni.filter((d) => d > 0));
  const tollGap = 1e-7 * scalaLunghezza;
  /** Speeds below this are rest (SPEC §7.2: ε_v, 1e-6 m/s at the laboratory scale). */
  const epsV = 1e-6 * scalaLunghezza;
  const prodV = (r: readonly number[]) => {
    let s = 0;
    for (const m of mobili) if (m.dof >= 0) s += r[m.dof]! * m.velocita.x + r[m.dof + 1]! * m.velocita.y;
    return s;
  };

  for (const m of mobili) {
    if (m.dof < 0) continue;
    massaInversa[m.dof] = 1 / m.massa;
    massaInversa[m.dof + 1] = 1 / m.massa;
    if (parametri.g > 0)
      aggiungiForza({
        tipo: 'peso',
        corpo: m.id,
        origine: null,
        vettore: { x: 0, y: -m.massa * parametri.g },
      });
    const { tipo, coefficiente } = parametri.mezzo;
    const v = m.velocita;
    const k =
      tipo === 'lineare' ? coefficiente : tipo === 'quadratica' ? coefficiente * Math.hypot(v.x, v.y) : 0;
    if (k > 0 && (v.x !== 0 || v.y !== 0))
      aggiungiForza({
        tipo: 'resistenza',
        corpo: m.id,
        origine: null,
        vettore: { x: -k * v.x, y: -k * v.y },
      });
  }

  const ix = indice(oggetti);
  for (const o of oggetti) {
    if (o.tipo === 'forza') {
      if (!forzaAttiva(o, istante.t)) continue;
      aggiungiForza({
        tipo: 'applicata',
        corpo: o.corpo,
        origine: o.id,
        vettore: { x: o.modulo * Math.cos(o.angolo), y: o.modulo * Math.sin(o.angolo) },
      });
    } else if (o.tipo === 'molla' || o.tipo === 'asta_rigida') {
      const pa = puntoAggancio(ix, o.a);
      const pb = puntoAggancio(ix, o.b);
      if (!pa || !pb) continue;
      const d = { x: pb.x - pa.x, y: pb.y - pa.y };
      const l = Math.hypot(d.x, d.y);
      if (l === 0) {
        problemi.push({ tipo: 'geometria_impossibile', oggetti: [o.id] });
        continue;
      }
      const u = { x: d.x / l, y: d.y / l };
      if (o.tipo === 'molla') {
        const f = o.k * (l - o.lunghezzaRiposo);
        // a spring hung on a fixed surface pulls only the body at its other end
        if (o.a.corpo && perId.has(o.a.corpo))
          aggiungiForza({
            tipo: 'elastica',
            corpo: o.a.corpo,
            origine: o.id,
            vettore: { x: f * u.x, y: f * u.y },
          });
        if (o.b.corpo && perId.has(o.b.corpo))
          aggiungiForza({
            tipo: 'elastica',
            corpo: o.b.corpo,
            origine: o.id,
            vettore: { x: -f * u.x, y: -f * u.y },
          });
      } else {
        const r = riga();
        metti(r, o.b.corpo, u);
        metti(r, o.a.corpo, u, -1);
        const vr = { x: vel(o.b.corpo).x - vel(o.a.corpo).x, y: vel(o.b.corpo).y - vel(o.a.corpo).y };
        const vperp = vr.x * -u.y + vr.y * u.x;
        vincoli.push({ j: r, c: (vperp * vperp) / l, unilaterale: false, attrito: null });
        origini.push({ tipo: 'asta', id: o.id, u, a: o.a.corpo, b: o.b.corpo });
        scarti.push(l - o.lunghezza);
        chiavi.push(`a:${o.id}`);
      }
    } else if (o.tipo === 'fune') {
      const f = percorsoFune(o, ix);
      if (!f) {
        problemi.push({ tipo: 'geometria_impossibile', oggetti: [o.id] });
        continue;
      }
      const tollL = 1e-9 * Math.max(o.lunghezza, scalaLunghezza);
      if (f.lunghezza > o.lunghezza + tollL && !istante.simulazione) {
        problemi.push({ tipo: 'fune_troppo_corta', oggetti: [o.id] });
        continue;
      }
      const tenuta = istante.tenuti?.has(`f:${o.id}`) ?? false;
      if (!tenuta && f.lunghezza < o.lunghezza - tollL) {
        problemi.push({ tipo: 'fune_allentata', oggetti: [o.id] });
        continue;
      }
      // g = L0 − L ≥ 0: on each free segment the node it leaves gets +u, the node it reaches −u
      const r = riga();
      let c = 0;
      const tratti: { u: Vec2; da: string | null; a: string | null }[] = [];
      for (const t of f.tratti) {
        const da = f.nodi[t.i]!.aggancio.corpo;
        const a = f.nodi[t.j]!.aggancio.corpo;
        metti(r, da, t.u);
        metti(r, a, t.u, -1);
        const vr = { x: vel(a).x - vel(da).x, y: vel(a).y - vel(da).y };
        const vperp = vr.x * -t.u.y + vr.y * t.u.x;
        if (t.lunghezza > 0) c -= (vperp * vperp) / t.lunghezza;
        tratti.push({ u: t.u, da, a });
      }
      // a rope already going slack (its ends approaching) cannot pull
      if (!tenuta && prodV(r) > epsV) {
        problemi.push({ tipo: 'fune_allentata', oggetti: [o.id] });
        continue;
      }
      vincoli.push({ j: r, c, unilaterale: true, attrito: null });
      origini.push({ tipo: 'fune', id: o.id, tratti });
      scarti.push(o.lunghezza - f.lunghezza);
      chiavi.push(`f:${o.id}`);
    }
  }

  // contacts: each movable thing against the surfaces and against the other bodies
  const fisse = superfici(oggetti);
  const contatti: { a: Mobile; altro: string; b: Mobile | null; sagoma: Sagoma; materiale: Materiale }[] = [];
  // boxes that do not even come close cannot touch: such pairs are not even considered
  const margine = 2 * tollGap;
  type Riquadro = { min: Vec2; max: Vec2 } | null;
  const lontani = (ra: Riquadro, rb: Riquadro) =>
    ra !== null &&
    rb !== null &&
    (ra.min.x > rb.max.x + margine ||
      rb.min.x > ra.max.x + margine ||
      ra.min.y > rb.max.y + margine ||
      rb.min.y > ra.max.y + margine);
  const riquadriMobili = mobili.map((m) => riquadroSagoma(m.sagoma));
  const riquadriFisse = fisse.map((f) => riquadroSagoma(f.sagoma));
  mobili.forEach((a, i) => {
    if (a.dof < 0) return;
    const ra = riquadriMobili[i]!;
    fisse.forEach((s, f) => {
      if (lontani(ra, riquadriFisse[f]!)) return;
      contatti.push({
        a,
        altro: s.id,
        b: null,
        sagoma: s.sagoma,
        materiale: materialeCoppia(scena, a.id, s.id, s.materiale),
      });
    });
    mobili.forEach((b, j) => {
      if (j === i || (b.dof >= 0 && j < i)) return;
      if (lontani(ra, riquadriMobili[j]!)) return;
      const superficie = materialeMobile.get(b.id) ?? materialeMobile.get(a.id) ?? null;
      contatti.push({
        a,
        altro: b.id,
        b,
        sagoma: b.sagoma,
        materiale: materialeCoppia(scena, a.id, b.id, superficie),
      });
    });
  });
  for (const k of contatti) {
    const g = contatto(k.a.sagoma, k.sagoma);
    if (!g || g.gap > tollGap) continue;
    if (g.gap < -1e-4 * scalaLunghezza)
      problemi.push({ tipo: 'compenetrazione', oggetti: [k.a.id, k.altro] });
    const n = g.normale;
    const t = { x: -n.y, y: n.x };
    const bId = k.b ? k.b.id : null;
    const jn = riga();
    metti(jn, k.a.id, n);
    metti(jn, bId, n, -1);
    // bodies already separating cannot push each other
    if (prodV(jn) > epsV && !istante.tenuti?.has(`c:${k.a.id}|${k.altro}`)) continue;
    const vr = { x: k.a.velocita.x - vel(bId).x, y: k.a.velocita.y - vel(bId).y };
    let c = 0;
    if (g.radiale && g.radiale.d > 0) {
      const vperp = vr.x * t.x + vr.y * t.y;
      c = (g.radiale.segno * vperp * vperp) / g.radiale.d;
    }
    const m = k.materiale;
    let attrito: Vincolo['attrito'] = null;
    if (!m.liscia && (m.muStatico > 0 || m.muDinamico > 0)) {
      const jt = riga();
      metti(jt, k.a.id, t);
      metti(jt, bId, t, -1);
      const vt = vr.x * t.x + vr.y * t.y;
      attrito = {
        jt,
        ct: 0,
        muS: m.muStatico,
        muK: m.muDinamico,
        scivolando: Math.abs(vt) > epsV ? (vt > 0 ? 1 : -1) : 0,
      };
    }
    vincoli.push({ j: jn, c, unilaterale: true, attrito });
    origini.push({
      tipo: 'contatto',
      a: k.a.id,
      b: bId,
      altro: k.altro,
      normale: n,
      tangente: t,
      restituzione: coppia(scena, k.a.id, k.altro)?.restituzione ?? parametri.restituzione,
      mu: m.liscia ? 0 : m.muDinamico,
    });
    scarti.push(g.gap);
    chiavi.push(`c:${k.a.id}|${k.altro}`);
  }

  let scalaForza = 0;
  for (const f of forzeAttive) scalaForza += Math.hypot(f.vettore.x, f.vettore.y);
  if (!(scalaForza > 0)) scalaForza = 1;
  const invMax = Math.max(0, ...massaInversa);
  const scalaAccelerazione = Math.max(scalaForza * invMax, parametri.g, 1e-300);
  return {
    mobili,
    perId,
    n,
    massaInversa,
    forze,
    forzeAttive,
    vincoli,
    origini,
    scarti,
    chiavi,
    scalaForza,
    scalaAccelerazione,
    scalaLunghezza,
    problemi,
  };
}
