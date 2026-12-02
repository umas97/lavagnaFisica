// SPEC §17: the engine's share of «simulation + drawing, 20 bodies». Twenty discs in a box for
// 10 s of simulated time: the cost of each simulated second must leave room for drawing in a
// 60 fps frame (the loop gives the engine at most 10 ms of each 16.7 ms frame, 600 ms a second).
import { expect, it } from 'vitest';
import { avanza, DT_LABORATORIO, valuta } from '../../src/fisica/simulazione/passo';
import { statoIniziale } from '../../src/fisica/simulazione/stato';
import { ventiDischi } from './venti-dischi';

it('§17 motore: 20 dischi, ogni secondo simulato costa meno di 600 ms', () => {
  let s = statoIniziale(ventiDischi());
  let v = valuta(s);
  // warm-up: the code is compiled, then the measured run starts again from the beginning
  for (let i = 0; i < 1000; i++) ({ stato: s, fine: v } = avanza(s, 1, DT_LABORATORIO, v));
  s = statoIniziale(ventiDischi());
  v = valuta(s);
  const secondi: number[] = [];
  let urti = 0;
  for (let k = 0; k < 10; k++) {
    const t0 = performance.now();
    for (let i = 0; i < 1000; i++) {
      const r = avanza(s, 1, DT_LABORATORIO, v);
      s = r.stato;
      v = r.fine;
      urti += r.urti.length;
    }
    secondi.push(performance.now() - t0);
  }
  const ordinati = [...secondi].sort((a, b) => a - b);
  console.log(
    `MISURA motore 20 dischi, ms per secondo simulato: ${secondi.map((x) => x.toFixed(0)).join(' ')}; ` +
      `mediana ${ordinati[5]!.toFixed(0)}, peggiore ${ordinati[9]!.toFixed(0)}; urti ${urti}`,
  );
  expect(ordinati[9]!).toBeLessThan(600);
}, 120_000);
