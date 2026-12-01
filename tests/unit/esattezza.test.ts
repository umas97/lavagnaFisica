import { describe, expect, it } from 'vitest';
import { esattezzaPiuDebole } from '../../src/fisica/esattezza';

describe('esattezza (SPEC §2.1)', () => {
  it('combinare grandezze non le rende mai più esatte', () => {
    expect(esattezzaPiuDebole()).toBe('esatta');
    expect(esattezzaPiuDebole('esatta', 'esatta')).toBe('esatta');
    expect(esattezzaPiuDebole('esatta', 'integrata')).toBe('integrata');
    expect(esattezzaPiuDebole('indeterminata', 'integrata', 'esatta')).toBe('indeterminata');
    expect(esattezzaPiuDebole('esatta', 'non_valida', 'indeterminata')).toBe('non_valida');
  });
});
