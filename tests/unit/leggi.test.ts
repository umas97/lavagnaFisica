// Test 35: reading typed values — "200 g", "1,5 kN", "30°", "1,2e3 N", incompatible units refused.
import { describe, expect, it } from 'vitest';
import { leggi } from '../../src/formato/leggi';

function valore(testo: string, ...args: Parameters<typeof leggi> extends [string, ...infer R] ? R : never) {
  const r = leggi(testo, ...args);
  if (!r.ok) throw new Error(`${testo}: ${r.errore}`);
  return r.valore;
}

describe('test 35: lettura dei valori digitati', () => {
  it('esempi della specifica', () => {
    expect(valore('200 g', 'massa')).toBeCloseTo(0.2, 15);
    expect(valore('1,5 kN', 'forza')).toBe(1500);
    expect(valore('30°', 'angolo')).toBeCloseTo(Math.PI / 6, 15);
    expect(valore('1,2e3 N', 'forza')).toBe(1200);
    expect(valore('3,0·10^8 m/s', 'velocita')).toBe(3e8);
  });

  it("notazioni dell'esponente", () => {
    expect(valore('3,0·10⁸ m/s', 'velocita')).toBe(3e8);
    expect(valore('1,6·10⁻¹⁹ C', 'carica')).toBeCloseTo(1.6e-19, 30);
    expect(valore('1.6x10^-19 C', 'carica')).toBeCloseTo(1.6e-19, 30);
    expect(valore('6,67*10^(-11)', 'adimensionale')).toBeCloseTo(6.67e-11, 25);
    expect(valore('2E-3 kg', 'massa')).toBe(0.002);
  });

  it('virgola o punto, migliaia, segni', () => {
    expect(valore('2.5 kg', 'massa')).toBe(2.5);
    expect(valore(',5 m', 'lunghezza')).toBe(0.5);
    expect(valore('1.500.000 m', 'lunghezza')).toBe(1.5e6);
    expect(valore('1.500,5 N', 'forza')).toBe(1500.5);
    expect(valore('15\u202f000 N', 'forza')).toBe(15000);
    expect(valore('−4,2 N', 'forza')).toBe(-4.2);
    expect(valore('-4,2 N', 'forza')).toBe(-4.2);
    expect(valore('+3 m', 'lunghezza')).toBe(3);
  });

  it('senza unità vale quella del campo, o quella SI', () => {
    expect(valore('35', 'lunghezza', 'cm')).toBeCloseTo(0.35, 15);
    expect(valore('35', 'lunghezza')).toBe(35);
    expect(valore('30', 'angolo')).toBeCloseTo(Math.PI / 6, 15);
  });

  it('prefissi e unità accettate', () => {
    expect(valore('5 µC', 'carica')).toBeCloseTo(5e-6, 20);
    expect(valore('5 uC', 'carica')).toBeCloseTo(5e-6, 20);
    expect(valore('72 km/h', 'velocita')).toBeCloseTo(20, 12);
    expect(valore('2 min', 'tempo')).toBe(120);
    expect(valore('0,5 rad', 'angolo')).toBe(0.5);
    expect(valore('9,81 m/s^2', 'accelerazione')).toBe(9.81);
    expect(valore('1,2 t', 'massa')).toBe(1200);
    expect(valore('20 %', 'adimensionale')).toBeCloseTo(0.2, 15);
    expect(valore('3 MN', 'forza')).toBe(3e6);
    expect(valore('3 mN', 'forza')).toBeCloseTo(3e-3, 18);
  });

  it('unità incompatibili rifiutate con il motivo', () => {
    expect(leggi('5 N', 'massa')).toEqual({
      ok: false,
      errore: 'unita_incompatibile',
      dimensioneTrovata: 'forza',
    });
    expect(leggi('3 kg', 'lunghezza')).toMatchObject({ ok: false, errore: 'unita_incompatibile' });
    expect(leggi('3 furlong', 'lunghezza')).toEqual({ ok: false, errore: 'unita_sconosciuta' });
  });

  it('testo non numerico o ambiguo', () => {
    expect(leggi('', 'massa')).toEqual({ ok: false, errore: 'vuoto' });
    expect(leggi('   ', 'massa')).toEqual({ ok: false, errore: 'vuoto' });
    expect(leggi('abc', 'massa')).toEqual({ ok: false, errore: 'numero' });
    expect(leggi('1,2,3 kg', 'massa')).toEqual({ ok: false, errore: 'numero' });
    expect(leggi('1.50.0 kg', 'massa')).toEqual({ ok: false, errore: 'numero' });
    expect(leggi('1e999 m', 'lunghezza')).toEqual({ ok: false, errore: 'numero' });
  });
});
