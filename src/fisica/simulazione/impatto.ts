// Locating an impact inside a step without bisecting the whole step (SPEC §7.4). Inside a step the
// accelerations are those of its start, so every body moves on a known parabola until the step is
// projected: the gap of a pair along it is pure geometry, cheap to evaluate many times. Its root is
// found there, and the step is integrated once to that instant instead of some thirty times.
import { contatto, type Sagoma, type SagomaCorpo } from '../collisioni/contatti';
import type { Vec2 } from '../modello/vettore';
import type { Mobile } from '../sistema/assembla';
import { superfici } from '../sistema/forme';
import type { Valutazione } from './passo';
import type { StatoSimulazione } from './stato';

/** The touch aimed at: a gap this small (a fraction of the scale) is touching, not overlapping. */
const TOCCO = 1e-10;
const GIRI = 60;

function sposta<S extends Sagoma>(s: S, d: Vec2): S {
  switch (s.tipo) {
    case 'cerchio':
      return { ...s, centro: { x: s.centro.x + d.x, y: s.centro.y + d.y } };
    case 'poligono':
      return { ...s, punti: s.punti.map((p) => ({ x: p.x + d.x, y: p.y + d.y })) };
    default:
      return s;
  }
}

/**
 * The first instant in (s.t, tFine) at which a contact that `fine` finds overlapping, and that
 * was not there at the start (`ini`), touches: null if `fine` has none or the geometry says
 * otherwise (then the caller bisects).
 */
export function istanteContatto(
  s: StatoSimulazione,
  ini: Valutazione,
  fine: Valutazione,
  tFine: number,
): number | null {
  const noti = new Set(ini.sis.chiavi);
  const a = ini.esito.accelerazione;
  const h = tFine - s.t;
  const tocco = TOCCO * ini.sis.scalaLunghezza;
  const sagomaAl = (m: Mobile, tau: number) =>
    m.dof < 0
      ? m.sagoma
      : sposta(m.sagoma, {
          x: m.velocita.x * tau + 0.5 * a[m.dof]! * tau * tau,
          y: m.velocita.y * tau + 0.5 * a[m.dof + 1]! * tau * tau,
        });
  let fisse: Map<string, Sagoma> | null = null;
  let primo: number | null = null;
  fine.sis.chiavi.forEach((chiave, k) => {
    const o = fine.sis.origini[k]!;
    if (o.tipo !== 'contatto' || noti.has(chiave) || !(fine.sis.scarti[k]! < 0)) return;
    const ma = ini.sis.perId.get(o.a);
    if (!ma) return;
    const mb = ini.sis.perId.get(o.altro);
    let sb: Sagoma | undefined;
    if (!mb) {
      fisse ??= new Map(superfici(s.scena.oggetti).map((f) => [f.id, f.sagoma]));
      sb = fisse.get(o.altro);
      if (!sb) return;
    }
    const gap = (tau: number) => {
      const g = contatto(sagomaAl(ma, tau) as SagomaCorpo, mb ? sagomaAl(mb, tau) : sb!);
      return g ? g.gap - tocco : NaN;
    };
    let basso = 0;
    let alto = primo === null ? h : primo - s.t;
    if (!(gap(basso) > 0) || !(gap(alto) < 0)) return;
    for (let i = 0; i < GIRI; i++) {
      const medio = 0.5 * (basso + alto);
      if (gap(medio) > 0) basso = medio;
      else alto = medio;
    }
    // the last instant still short of the touch: the contact is there, not overlapping
    primo = s.t + basso;
  });
  return primo;
}
