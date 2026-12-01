// Force symbols on the board and in the panels (SPEC §8.2): subscripts only when needed.
import { describe, expect, it } from 'vitest';
import { risolvi } from '../../src/fisica/risolvi';
import { etichette, testoEtichetta } from '../../src/lavagna/etichette';
import { blocco, forza, piano, scena, suolo, sulPiano } from './fisica/costruttori';

const nomi = (s: ReturnType<typeof scena>) => {
  const sol = risolvi(s);
  return etichette(s, sol).map((e, i) => `${sol.forze[i]!.corpo}:${testoEtichetta(e)}`);
};

describe('etichette delle forze', () => {
  it('un corpo solo: P e N senza pedici', () => {
    expect(nomi(scena([suolo(), blocco('A', 1, { x: 0, y: 0.1 })]))).toEqual(['A:P', 'A:N']);
  });

  it('due corpi a contatto: P_A, P_B, N_AB e N_BA; la forza applicata col suo nome', () => {
    const s = scena([
      suolo(),
      blocco('A', 1, { x: 0, y: 0.1 }),
      blocco('B', 1, { x: 0.4, y: 0.1 }),
      forza('F', 'A', 3),
    ]);
    expect(nomi(s)).toEqual(
      expect.arrayContaining(['A:P_A', 'B:P_B', 'A:N_A', 'B:N_B', 'A:N_AB', 'B:N_BA', 'A:F']),
    );
  });

  it('cuneo mobile: anche lui ha il suo pedice', () => {
    const th = Math.PI / 6;
    const s = scena([
      suolo(),
      piano('w', th, 3, undefined, true, 5),
      blocco('A', 1, sulPiano(th, 1.5, 0.2), 0.4, 0.2, th),
    ]);
    expect(nomi(s)).toEqual(expect.arrayContaining(['w:P_w', 'A:P_A', 'A:N_Aw', 'w:N_wA']));
  });
});
