// SPEC §17: instantaneous solution with 20 bodies and about 40 constraints, median < 1 ms and
// p99 < 3 ms on the development machine. Ten "block on the table + hanging mass" pairs (with
// friction) and ten blocks stacked in pairs: 20 + 10 bodies' worth of contacts, ropes, friction.
import { expect, it } from 'vitest';
import { indice } from '../../src/fisica/geometria/agganci';
import { percorsoFune } from '../../src/fisica/geometria/fune';
import type { Oggetto } from '../../src/fisica/modello/scena';
import { risolvi } from '../../src/fisica/risolvi';
import { al, blocco, carrucola, fune, punto, ruvido, scena } from '../unit/fisica/costruttori';

function scenaGrande() {
  const oggetti: Oggetto[] = [];
  for (let k = 0; k < 10; k++) {
    const y = k * 3;
    oggetti.push(
      {
        tipo: 'segmento',
        id: `t${k}`,
        nome: `t${k}`,
        materiale: ruvido(0.2, 0.1),
        a: { x: -3, y },
        b: { x: 2, y },
      },
      blocco(`A${k}`, 4, { x: 0, y: y + 0.1 }, 0.4, 0.2),
      carrucola(`c${k}`, { x: 2.2, y: y + 0.1 - 0.1 }, 0.1),
      punto(`B${k}`, 1, { x: 2.3, y: y - 1 }),
      fune(`f${k}`, al(`A${k}`), al(`B${k}`), [{ carrucola: `c${k}`, antiorario: false }], 1),
    );
  }
  const ix = indice(oggetti);
  return scena(
    oggetti.map((o) => (o.tipo === 'fune' ? { ...o, lunghezza: percorsoFune(o, ix)!.lunghezza } : o)),
  );
}

it('20 corpi: mediana < 1 ms, p99 < 3 ms', () => {
  const s = scenaGrande();
  const prima = risolvi(s);
  expect(prima.valida).toBe(true);
  expect(prima.corpi.size).toBe(20);
  // the first runs compile the code: they are not what the teacher waits for
  for (let i = 0; i < 100; i++) risolvi({ ...s, oggetti: [...s.oggetti] });
  const tempi: number[] = [];
  for (let i = 0; i < 300; i++) {
    const t0 = performance.now();
    risolvi({ ...s, oggetti: [...s.oggetti] });
    tempi.push(performance.now() - t0);
  }
  tempi.sort((a, b) => a - b);
  const mediana = tempi[150]!;
  const p99 = tempi[297]!;
  console.log(`MISURA solutore 20 corpi: mediana ${mediana.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms`);
  expect(mediana).toBeLessThan(1);
  expect(p99).toBeLessThan(3);
});
