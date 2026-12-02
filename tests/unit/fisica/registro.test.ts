// The recording of a simulation (SPEC §7.4) and the series of the graphs (SPEC §8.4).
import { describe, expect, it } from 'vitest';
import { avanza } from '../../../src/fisica/simulazione/passo';
import { Registro } from '../../../src/fisica/simulazione/registro';
import { CalcoloSerie, csv, valore, type Serie } from '../../../src/fisica/simulazione/serie';
import { statoIniziale, type StatoSimulazione } from '../../../src/fisica/simulazione/stato';
import { blocco, G, piano, scena, sulPiano } from './costruttori';

const TH = Math.PI / 6;
const scena0 = () => scena([piano('p', TH, 5), blocco('A', 2, sulPiano(TH, 4, 0.2), 0.4, 0.2, TH)]);

function registra(
  capacita: number,
  frame: number,
  passiPerFrame = 5,
): { r: Registro; stati: StatoSimulazione[] } {
  const r = new Registro(scena0(), capacita);
  let s = statoIniziale(r.iniziale);
  const stati = [s];
  r.aggiungi(s);
  for (let i = 0; i < frame; i++) {
    s = avanza(s, passiPerFrame).stato;
    stati.push(s);
    r.aggiungi(s);
  }
  return { r, stati };
}

describe('registro', () => {
  it('ricostruisce lo stato di ogni fotogramma', () => {
    const { r, stati } = registra(100, 20);
    expect(r.length).toBe(21);
    const i = 13;
    const s = r.stato(i);
    expect(s.t).toBe(stati[i]!.t);
    expect(JSON.stringify(s.scena)).toBe(JSON.stringify(stati[i]!.scena));
  });

  it('pieno, scarta i più vecchi; cerca trova l’ultimo fotogramma non dopo t', () => {
    const { r, stati } = registra(10, 25);
    expect(r.length).toBe(10);
    expect(r.tempo(0)).toBe(stati[16]!.t);
    expect(r.cerca(stati[20]!.t + 1e-6)).toBe(4);
    expect(r.cerca(-1)).toBe(0);
    expect(r.cerca(1e9)).toBe(9);
  });

  it('tronca il futuro', () => {
    const { r, stati } = registra(100, 20);
    r.tronca(stati[7]!.t);
    expect(r.length).toBe(8);
  });
});

describe('serie dei grafici', () => {
  it('accelerazione dal solutore: g sin θ lungo il piano liscio', () => {
    const { r } = registra(100, 5);
    expect(valore(r, 3, { corpo: 'A', grandezza: 'a' })).toBeCloseTo(G * Math.sin(TH), 12);
  });

  it('la cache coincide col calcolo da capo, anche dopo lo scorrimento e il troncamento', () => {
    const serie: Serie[] = [
      { corpo: 'A', grandezza: 'x' },
      { corpo: 'A', grandezza: 'v' },
      { corpo: null, grandezza: 'meccanica' },
    ];
    const r = new Registro(scena0(), 12);
    const calcolo = new CalcoloSerie(r);
    let s = statoIniziale(r.iniziale);
    r.aggiungi(s);
    const controlla = () => {
      const { tempi, valori } = calcolo.aggiorna(serie);
      expect(tempi).toEqual(Array.from({ length: r.length }, (_, i) => r.tempo(i)));
      serie.forEach((x, k) =>
        expect(valori[k]).toEqual(Array.from({ length: r.length }, (_, i) => valore(r, i, x))),
      );
    };
    for (let i = 0; i < 30; i++) {
      s = avanza(s, 3).stato;
      r.aggiungi(s);
      controlla();
    }
    r.tronca(r.tempo(5));
    controlla();
    s = r.stato(5);
    for (let i = 0; i < 3; i++) {
      s = avanza(s, 7).stato;
      r.aggiungi(s);
      controlla();
    }
  });

  it('CSV con intestazione e punto decimale', () => {
    expect(csv(['x_A (m)'], [0, 0.5], [[1, 1.25]])).toBe('"t (s)","x_A (m)"\n0,1\n0.5,1.25\n');
  });
});
