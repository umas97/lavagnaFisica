// Arrow scales (SPEC §8.2): automatic in 1-2-5 steps, or locked so arrows stay proportional.
import { describe, expect, it } from 'vitest';
import type { Soluzione } from '../../src/fisica/soluzione';
import { scaleFrecce } from '../../src/lavagna/scale';

const g = 9.81;
/** One body sliding down a smooth incline of `gradi`: a = g·sin θ, weight m·g. */
function piano(gradi: number, valida = true, massa = 1, corpo = 'b'): Soluzione {
  const a = g * Math.sin((gradi * Math.PI) / 180);
  return {
    corpi: new Map([[corpo, { accelerazione: { x: a, y: 0 }, esattezza: 'esatta', fisso: false }]]),
    forze: [{ vettore: { x: 0, y: -massa * g }, corpo, punto: { x: 0, y: 0 } }],
    avvisi: [],
    residuo: 0,
    valida,
  } as unknown as Soluzione;
}

describe('scaleFrecce', () => {
  it('automatic: the scale jumps at a 1-2-5 step, so the arrow can grow as a shrinks', () => {
    const sopra = scaleFrecce(piano(19));
    const sotto = scaleFrecce(piano(17));
    expect(sopra.accelerazione).toBe(2);
    expect(sotto.accelerazione).toBe(1);
    const lunghezza = (gradi: number, scala: number) => (g * Math.sin((gradi * Math.PI) / 180)) / scala;
    expect(lunghezza(17, sotto.accelerazione)).toBeGreaterThan(lunghezza(19, sopra.accelerazione));
  });

  it('locked: the first scale is kept, for every angle', () => {
    const prima = scaleFrecce(piano(30), 'doc');
    for (const gradi of [25, 19, 17, 9, 3]) expect(scaleFrecce(piano(gradi), 'doc')).toEqual(prima);
  });

  it('locked: a kind with no arrow yet is fixed at its first nonzero value', () => {
    expect(scaleFrecce(piano(0), 'zero').accelerazione).toBe(1);
    const fissata = scaleFrecce(piano(10), 'zero').accelerazione;
    expect(scaleFrecce(piano(60), 'zero').accelerazione).toBe(fissata);
  });

  it('locked: an invalid solution does not fix the scale', () => {
    scaleFrecce(piano(10, false), 'non-valida');
    expect(scaleFrecce(piano(60), 'non-valida')).toEqual(scaleFrecce(piano(60)));
  });

  it('locked: a new value keeps the scale, a new body starts it again', () => {
    const prima = scaleFrecce(piano(30), 'corpi');
    expect(scaleFrecce(piano(30, true, 20), 'corpi')).toEqual(prima);
    expect(scaleFrecce(piano(30, true, 20, 'c'), 'corpi')).toEqual(scaleFrecce(piano(30, true, 20, 'c')));
  });

  it('locked: an invalid first drawing of another document does not borrow its scale', () => {
    scaleFrecce(piano(60), 'tre');
    expect(scaleFrecce(piano(5, false), 'quattro')).toEqual(scaleFrecce(piano(5, false)));
  });

  it('another document or unlocking starts again from the automatic scale', () => {
    scaleFrecce(piano(60), 'uno');
    expect(scaleFrecce(piano(5), 'due')).toEqual(scaleFrecce(piano(5)));
  });
});
