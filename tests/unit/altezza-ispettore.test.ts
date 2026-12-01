// Decision 39: the inspector strip on phones can be resized, within limits.
import { describe, expect, it } from 'vitest';
import { ALTEZZA_MIN, altezzaPredefinita, limitaAltezza } from '../../src/ui/altezzaIspettore';

describe('altezza dell’ispettore sul telefono', () => {
  it('parte da max(160 px, 25 % dello schermo)', () => {
    expect(altezzaPredefinita(844)).toBe(211);
    expect(altezzaPredefinita(500)).toBe(160);
  });

  it('non scende sotto il minimo né supera il 70 % dello schermo', () => {
    expect(limitaAltezza(50, 844)).toBe(ALTEZZA_MIN);
    expect(limitaAltezza(300, 844)).toBe(300);
    expect(limitaAltezza(800, 844)).toBe(591);
  });

  it('su uno schermo bassissimo vale comunque il minimo', () => {
    expect(limitaAltezza(500, 100)).toBe(ALTEZZA_MIN);
  });
});
