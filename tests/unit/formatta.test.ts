// Test 34: formatting — comma, prefixes, significant digits, clean zero (SPEC §2.1), scientific notation.
import { describe, expect, it } from 'vitest';
import { formatta } from '../../src/formato/formatta';
import { formattaFisso, formattaScientifico } from '../../src/formato/numeri';
import type { Dimensione } from '../../src/formato/unita';

const f = (v: number, d: Dimensione, cifre?: number, scala?: number) =>
  formatta(v, d, { ...(cifre ? { cifre } : {}), ...(scala ? { scala } : {}) }).testo.replace(/\u00a0/g, ' ');

describe('test 34: formattazione', () => {
  it('virgola decimale e zeri finali (decisione 11)', () => {
    expect(f(2, 'massa')).toBe('2,00 kg');
    expect(f(19.62, 'forza')).toBe('19,6 N');
    expect(f(10, 'velocita')).toBe('10,0 m/s');
    expect(f(2.7777, 'accelerazione')).toBe('2,78 m/s²');
  });

  it('prefissi automatici approvati (decisione 12)', () => {
    expect(f(0.0032, 'forza')).toBe('3,20 mN');
    expect(f(1500, 'forza')).toBe('1,50 kN');
    expect(f(0.35, 'lunghezza')).toBe('35,0 cm');
    expect(f(0.005, 'lunghezza')).toBe('5,00 mm');
    expect(f(1, 'lunghezza')).toBe('1,00 m');
    expect(f(0.01, 'lunghezza')).toBe('1,00 cm');
    expect(f(12500, 'lunghezza')).toBe('12,5 km');
    expect(f(0.2, 'massa')).toBe('200 g');
    expect(f(3e-5, 'massa')).toBe('30,0 mg');
    expect(f(2.5e-6, 'carica')).toBe('2,50 µC');
    expect(f(4e-9, 'carica')).toBe('4,00 nC');
    expect(f(0.05, 'campoB')).toBe('50,0 mT');
    expect(f(4500, 'energia')).toBe('4,50 kJ');
  });

  it('tempi lunghi in min, h, giorni', () => {
    expect(f(0.004, 'tempo')).toBe('4,00 ms');
    expect(f(45, 'tempo')).toBe('45,0 s');
    expect(f(150, 'tempo')).toBe('2,50 min');
    expect(f(5400, 'tempo')).toBe('1,50 h');
    expect(f(27.3 * 86400, 'tempo')).toBe('27,3 giorni');
  });

  it('nessuna «mkg» né prefissi su velocità e accelerazione', () => {
    expect(f(1e-4, 'massa')).toBe('100 mg');
    expect(f(0.002, 'velocita')).toBe('0,00200 m/s');
    expect(f(1e-4, 'velocita')).toBe('1,00·10⁻⁴ m/s');
  });

  it('notazione scientifica fuori dai prefissi', () => {
    expect(f(1.496e11, 'lunghezza')).toBe('1,50·10¹¹ m');
    expect(f(3.84e8, 'lunghezza')).toBe('3,84·10⁸ m');
    expect(f(5.97e24, 'massa')).toBe('5,97·10²⁴ kg');
    expect(f(1.6e-19, 'carica')).toBe('1,60·10⁻¹⁹ C');
    expect(f(3e8, 'velocita')).toBe('3,00·10⁸ m/s');
    expect(f(2e-4, 'lunghezza')).toBe('2,00·10⁻⁴ m');
  });

  it("il passaggio di unità tiene conto dell'arrotondamento", () => {
    expect(f(999.6, 'lunghezza')).toBe('1,00 km');
    expect(f(0.009996, 'lunghezza')).toBe('1,00 cm');
    expect(f(999999, 'velocita')).toBe('1,00·10⁶ m/s');
  });

  it('zero pulito: mai −0,000 né residui numerici', () => {
    expect(f(0, 'forza')).toBe('0 N');
    expect(f(-0, 'forza')).toBe('0 N');
    expect(f(3.4e-17, 'forza', 3, 19.6)).toBe('0 N');
    expect(f(-3.4e-17, 'forza', 3, 19.6)).toBe('0 N');
    // without a scale a small value is a real value
    expect(f(3.4e-17, 'forza')).toBe('3,40·10⁻¹⁷ N');
    // just above the threshold it is shown
    expect(f(1e-9, 'forza', 3, 19.6)).toBe('1,00·10⁻⁹ N');
  });

  it('segno meno tipografico', () => {
    expect(f(-4.24, 'forza')).toBe('−4,24 N');
    expect(f(-1.5e-20, 'carica')).toBe('−1,50·10⁻²⁰ C');
  });

  it('cifre significative da 2 a 6', () => {
    expect(f(Math.PI, 'lunghezza', 2)).toBe('3,1 m');
    expect(f(Math.PI, 'lunghezza', 6)).toBe('3,14159 m');
    expect(f(Math.PI, 'lunghezza', 1)).toBe('3,1 m'); // clamped to 2
    expect(f(Math.PI, 'lunghezza', 9)).toBe('3,14159 m'); // clamped to 6
  });

  it('angoli in gradi, senza spazio', () => {
    expect(f(Math.PI / 6, 'angolo')).toBe('30,0°');
    expect(f(Math.PI / 4, 'angolo', 4)).toBe('45,00°');
    expect(f((89.95 * Math.PI) / 180, 'angolo')).toBe('90,0°');
  });

  it('separatore delle migliaia sottile da 5 cifre', () => {
    expect(formattaFisso(1500, 4)).toBe('1500');
    expect(formattaFisso(15000, 5)).toBe('15\u202f000');
    expect(formattaFisso(123456.7, 6)).toBe('123\u202f457');
    expect(f(250000, 'velocita')).toBe('250\u202f000 m/s');
  });

  it('valori non finiti', () => {
    expect(f(Number.NaN, 'forza')).toBe('— N');
    expect(f(Number.POSITIVE_INFINITY, 'forza')).toBe('∞ N');
  });

  it('mantissa con le cifre richieste', () => {
    expect(formattaScientifico(1e-7, 3)).toBe('1,00·10⁻⁷');
    expect(formattaScientifico(-6.674e-11, 4)).toBe('−6,674·10⁻¹¹');
  });
});

describe('rumore binario', () => {
  it('9,81 · sin 30° si mostra 4,91 come sulla carta (4,905), non 4,90', () => {
    expect(formatta(9.81 * Math.sin(Math.PI / 6), 'accelerazione').testo).toBe('4,91\u00a0m/s²');
    expect(formatta(0.1 + 0.2, 'lunghezza', { cifre: 2 }).testo).toBe('30\u00a0cm');
  });
});
