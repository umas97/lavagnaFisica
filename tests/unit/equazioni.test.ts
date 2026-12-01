// SPEC §8.4: the equations of the body with the numbers substituted, built from the Solution.
import { describe, expect, it } from 'vitest';
import { assiPiano, equazione, proiezione, texNumero } from '../../src/ui/equazioni';

const th = Math.PI / 6;
// inclined-plane axes: x′ down the slope, y′ along the normal
const xp = { x: -Math.cos(th), y: -Math.sin(th) };

describe('equazioni con i numeri', () => {
  it('numeri e unità in KaTeX: virgola senza spazio, unità in tondo', () => {
    expect(texNumero('19,6 N')).toBe('19{,}6\\,\\mathrm{N}');
    expect(texNumero('−4,91 m/s²')).toBe('-4{,}91\\,\\mathrm{m/s^2}');
    expect(texNumero('30°')).toBe('30^\\circ');
  });

  it('il peso sugli assi del piano a 30° è P sin 30° lungo il piano', () => {
    const p = proiezione({ x: 0, y: -1 }, xp);
    expect(p.segno).toBe(1);
    expect(p.trig).toBe('\\sin 30^\\circ');
  });

  it('esempio della specifica: P sin θ − f_d = m a_x', () => {
    const m = 2;
    const P = { x: 0, y: -m * 9.81 };
    const fd = { x: Math.cos(th) * 4.24, y: Math.sin(th) * 4.24 };
    const a = (m * 9.81 * Math.sin(th) - 4.24) / m;
    const eq = equazione(
      [
        { etichetta: { simbolo: 'P', pedice: '' }, vettore: P, esattezza: 'esatta' },
        { etichetta: { simbolo: 'f', pedice: 'd' }, vettore: fd, esattezza: 'esatta' },
      ],
      xp,
      'x',
      m,
      a,
      'esatta',
    );
    expect(eq.simbolica).toBe('\\Sigma F_{x} = P\\,\\sin 30^\\circ - f_{\\mathrm{d}} = m\\,a_{x}');
    expect(eq.numerica).toBe(
      '19{,}6\\,\\mathrm{N}\\cdot \\sin 30^\\circ - 4{,}24\\,\\mathrm{N} = 2{,}00\\,\\mathrm{kg}\\cdot a_{x}',
    );
    expect(eq.risultato).toBe('a_{x} = 2{,}79\\,\\mathrm{m/s^2}');
  });

  it('con una forza indeterminata non si scrivono numeri', () => {
    const eq = equazione(
      [{ etichetta: { simbolo: 'N', pedice: '1' }, vettore: { x: 0, y: 3 }, esattezza: 'indeterminata' }],
      { x: 0, y: 1 },
      'y',
      1,
      0,
      'esatta',
    );
    expect(eq.numerica).toBeNull();
  });
});

describe('ordine dei termini (decisione 41)', () => {
  const termine = (simbolo: string, vettore: { x: number; y: number }) => ({
    etichetta: { simbolo, pedice: '' },
    vettore,
    esattezza: 'esatta' as const,
  });
  // the normal of a 30° plane rising right, and the weight: N − P cos 30° = m a_y′
  const n = { x: -Math.sin(th), y: Math.cos(th) };

  it('prima i termini positivi, anche se il peso viene prima nell’elenco', () => {
    const eq = equazione(
      [termine('P', { x: 0, y: -19.62 }), termine('N', { x: n.x * 16.99, y: n.y * 16.99 })],
      n,
      "y'",
      2,
      0,
      'esatta',
    );
    expect(eq.simbolica).toBe("\\Sigma F_{y'} = N - P\\,\\cos 30^\\circ = m\\,a_{y'}");
  });

  it('tutti negativi: restano nell’ordine e il primo porta il meno', () => {
    const eq = equazione(
      [termine('P', { x: 0, y: -1 }), termine('F', { x: 0, y: -2 })],
      { x: 0, y: 1 },
      'y',
      1,
      -3,
      'esatta',
    );
    expect(eq.simbolica).toBe('\\Sigma F_{y} = -P - F = m\\,a_{y}');
  });
});

describe('assi lungo il piano (decisione 40)', () => {
  // outward normal of a 30° plane rising to the right
  const n = { x: -Math.sin(th), y: Math.cos(th) };
  const vicino = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    expect(a.x).toBeCloseTo(b.x, 12);
    expect(a.y).toBeCloseTo(b.y, 12);
  };

  it('verso il basso: x′ scende lungo il piano, y′ è la normale', () => {
    const [x, y] = assiPiano(n, 'giu');
    vicino(x, xp);
    vicino(y, n);
  });

  it('verso l’alto: x′ sale lungo il piano, y′ non cambia', () => {
    const [x, y] = assiPiano(n, 'su');
    vicino(x, { x: Math.cos(th), y: Math.sin(th) });
    vicino(y, n);
  });

  it('anche sul piano che sale verso sinistra', () => {
    const m = { x: Math.sin(th), y: Math.cos(th) };
    expect(assiPiano(m, 'giu')[0].y).toBeLessThan(0);
    expect(assiPiano(m, 'su')[0].y).toBeGreaterThan(0);
  });
});
