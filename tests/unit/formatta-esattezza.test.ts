// SPEC §2.1: the formatter always honours the exactness of a computed value.
import { describe, expect, it } from 'vitest';
import { formattaGrandezza } from '../../src/formato/esattezza';

describe('formattazione con esattezza', () => {
  it('esatta: il numero; integrata: con ≈; indeterminata e non valida: mai un numero', () => {
    expect(formattaGrandezza(19.62, 'esatta', 'forza').testo).toBe('19,6 N');
    expect(formattaGrandezza(19.62, 'integrata', 'forza').testo).toBe('≈ 19,6 N');
    expect(formattaGrandezza(19.62, 'indeterminata', 'forza').testo).toBe('indeterminata');
    expect(formattaGrandezza(19.62, 'non_valida', 'forza').testo).toBe('—');
  });
});
