// Energies of the system (SPEC §8.1, §8.4): kinetic, gravitational potential (uniform gravity, from
// the chosen zero level), elastic, and the balance with what friction, drag and inelastic impacts
// dissipated and what the applied forces did. With every source counted the total
// K + U + dissipated − work stays constant: the energy bars show where the energy went.
import { indice, puntoAggancio } from '../geometria/agganci';
import { isCorpo } from '../modello/scena';
import { centroPiano } from '../sistema/assembla';
import type { StatoSimulazione } from './stato';

export interface Energie {
  readonly cinetica: number;
  readonly gravitazionale: number;
  readonly elastica: number;
  /** K + U. */
  readonly meccanica: number;
  readonly dissipata: number;
  /** Work done by the applied forces since the start. */
  readonly lavoro: number;
  /** K + U + dissipated − work: constant in time. */
  readonly totale: number;
}

export function energie(s: StatoSimulazione): Energie {
  const { oggetti, parametri } = s.scena;
  let cinetica = 0;
  let gravitazionale = 0;
  let elastica = 0;
  const quota = (y: number) => y - parametri.quotaZeroPotenziale;
  for (const o of oggetti) {
    if (isCorpo(o)) {
      if (o.fisso) continue;
      cinetica += 0.5 * o.massa * (o.velocita.x ** 2 + o.velocita.y ** 2);
      gravitazionale += o.massa * parametri.g * quota(o.posizione.y);
    } else if (o.tipo === 'piano_inclinato' && o.cuneo) {
      const v = s.velocitaCunei.get(o.id) ?? { x: 0, y: 0 };
      cinetica += 0.5 * o.cuneo.massa * (v.x ** 2 + v.y ** 2);
      gravitazionale += o.cuneo.massa * parametri.g * quota(centroPiano(o).y);
    }
  }
  const ix = indice(oggetti);
  for (const o of oggetti) {
    if (o.tipo !== 'molla') continue;
    const a = puntoAggancio(ix, o.a);
    const b = puntoAggancio(ix, o.b);
    if (!a || !b) continue;
    elastica += 0.5 * o.k * (Math.hypot(b.x - a.x, b.y - a.y) - o.lunghezzaRiposo) ** 2;
  }
  const meccanica = cinetica + gravitazionale + elastica;
  return {
    cinetica,
    gravitazionale,
    elastica,
    meccanica,
    dissipata: s.dissipata,
    lavoro: s.lavoro,
    totale: meccanica + s.dissipata - s.lavoro,
  };
}
