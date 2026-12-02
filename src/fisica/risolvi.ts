// Scene → Solution (SPEC §5.2): the only entry point of the engine for the instantaneous problem.
// The interface never computes physics: it reads what this returns.
import type { Esattezza } from './esattezza';
import type { Scena } from './modello/scena';
import type { Vec2 } from './modello/vettore';
import { assembla, type Istante, type Sistema } from './sistema/assembla';
import { risolviIstante } from './solutore/istantaneo';
import type { Avviso, ForzaCalcolata, Soluzione, StatoCorpoCalcolato, TipoForza } from './soluzione';

/** Values below this fraction of the scale are exact zeros (SPEC §2.1). */
const ZERO = 1e-12;

function pulisci(v: Vec2, scala: number): Vec2 {
  const z = (x: number) => (Math.abs(x) < ZERO * scala ? 0 : x);
  return { x: z(v.x), y: z(v.y) };
}

/** `istante`: during a simulation, the time and the velocity of the movable wedges. */
export function risolvi(scena: Scena, istante?: Istante): Soluzione {
  const sis = assembla(scena, istante);
  const avvisi: Avviso[] = sis.problemi.map((p) => ({ tipo: p.tipo, oggetti: p.oggetti }));
  const bloccante = sis.problemi.some(
    (p) => p.tipo === 'fune_troppo_corta' || p.tipo === 'geometria_impossibile',
  );

  const esito = risolviIstante({
    massaInversa: sis.massaInversa,
    forze: sis.forze,
    vincoli: sis.vincoli,
    scalaForza: sis.scalaForza,
    scalaAccelerazione: sis.scalaAccelerazione,
  });
  const valida = esito.ok && !bloccante;
  if (!esito.ok) avvisi.push({ tipo: 'non_risolto', oggetti: sis.mobili.map((m) => m.id) });
  const esattezzaDi = (k: number): Esattezza =>
    !valida ? 'non_valida' : esito.indeterminati.has(k) ? 'indeterminata' : 'esatta';
  if (valida && esito.indeterminati.size > 0) {
    avvisi.push({ tipo: 'iperstatico', oggetti: [...esito.indeterminati].map((k) => idVincolo(sis, k)) });
  }

  const forze: ForzaCalcolata[] = [];
  const centro = (id: string) => sis.perId.get(id)?.posizione ?? { x: 0, y: 0 };
  const aggiungi = (tipo: TipoForza, corpo: string | null, origine: string | null, v: Vec2, e: Esattezza) => {
    if (!corpo || !sis.perId.has(corpo)) return;
    forze.push({
      tipo,
      corpo,
      origine,
      punto: centro(corpo),
      vettore: pulisci(v, sis.scalaForza),
      esattezza: e,
    });
  };

  for (const f of sis.forzeAttive) {
    if (f.tipo === 'attrito_dinamico') continue;
    aggiungi(f.tipo, f.corpo, f.origine, f.vettore, valida ? 'esatta' : 'non_valida');
  }

  sis.origini.forEach((o, k) => {
    const modo = esito.modi[k]!;
    const l = esito.lambda[k]!;
    const e = esattezzaDi(k);
    if (o.tipo === 'contatto') {
      if (modo === 0) return;
      const n = { x: l * o.normale.x, y: l * o.normale.y };
      aggiungi('normale', o.a, o.altro, n, e);
      aggiungi('normale', o.b, o.a, { x: -n.x, y: -n.y }, e);
      const v = sis.vincoli[k]!;
      if (v.attrito) {
        const ft = esito.attrito[k]!;
        const tipo: TipoForza = modo === 1 ? 'attrito_statico' : 'attrito_dinamico';
        const f = { x: ft * o.tangente.x, y: ft * o.tangente.y };
        aggiungi(tipo, o.a, o.altro, f, e);
        aggiungi(tipo, o.b, o.a, { x: -f.x, y: -f.y }, e);
      }
    } else if (o.tipo === 'fune') {
      if (modo === 0) {
        avvisi.push({ tipo: 'fune_allentata', oggetti: [o.id] });
        return;
      }
      for (const t of o.tratti) {
        aggiungi('tensione', t.da, o.id, { x: l * t.u.x, y: l * t.u.y }, e);
        aggiungi('tensione', t.a, o.id, { x: -l * t.u.x, y: -l * t.u.y }, e);
      }
    } else {
      // massless rod: g = |pb − pa| − L, force λ·u on b and −λ·u on a
      aggiungi('tensione', o.b, o.id, { x: l * o.u.x, y: l * o.u.y }, e);
      aggiungi('tensione', o.a, o.id, { x: -l * o.u.x, y: -l * o.u.y }, e);
    }
  });

  const corpi = new Map<string, StatoCorpoCalcolato>();
  for (const m of sis.mobili) {
    const fisso = m.dof < 0;
    const a = fisso ? { x: 0, y: 0 } : { x: esito.accelerazione[m.dof]!, y: esito.accelerazione[m.dof + 1]! };
    corpi.set(m.id, {
      accelerazione: pulisci(a, sis.scalaAccelerazione),
      esattezza: valida ? 'esatta' : 'non_valida',
      fisso,
    });
  }
  return { corpi, forze, avvisi, residuo: esito.residuo, valida };
}

function idVincolo(sis: Sistema, k: number): string {
  const o = sis.origini[k]!;
  return o.tipo === 'contatto' ? o.altro : o.id;
}
