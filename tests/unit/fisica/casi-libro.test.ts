// Tests 18.1.1–9, 14, 15, 24 and 29 (SPEC §18): the book cases, with a relative tolerance of
// 1e-9 in statics. Each one compares the solver with the analytic solution.
import { describe, expect, it } from 'vitest';
import { indice } from '../../../src/fisica/geometria/agganci';
import { percorsoFune } from '../../../src/fisica/geometria/fune';
import { componenti } from '../../../src/fisica/grandezze/componenti';
import type { Oggetto } from '../../../src/fisica/modello/scena';
import { risolvi } from '../../../src/fisica/risolvi';
import type { Soluzione, TipoForza } from '../../../src/fisica/soluzione';
import {
  al,
  blocco,
  carrucola,
  forza,
  fune,
  G,
  piano,
  punto,
  ruvido,
  scena,
  suolo,
  sulPiano,
} from './costruttori';

const TOLL = 1e-9;

function una(s: Soluzione, corpo: string, tipo: TipoForza, origine?: string) {
  const f = s.forze.filter(
    (x) => x.corpo === corpo && x.tipo === tipo && (origine === undefined || x.origine === origine),
  );
  expect(f, `${tipo} su ${corpo}`).toHaveLength(1);
  return f[0]!;
}
const modulo = (v: { x: number; y: number }) => Math.hypot(v.x, v.y);
const acc = (s: Soluzione, id: string) => s.corpi.get(id)!.accelerazione;

function expectVicino(a: number, b: number, toll = TOLL) {
  expect(Math.abs(a - b), `${a} ≈ ${b}`).toBeLessThanOrEqual(toll * Math.max(Math.abs(b), 1));
}

/** Sets each rope's length to its geometric length: taut, as built on the board. */
function tese(oggetti: Oggetto[]): Oggetto[] {
  const ix = indice(oggetti);
  return oggetti.map((o) => (o.tipo === 'fune' ? { ...o, lunghezza: percorsoFune(o, ix)!.lunghezza } : o));
}

describe('18.1 — casi del libro', () => {
  it('1: corpo fermo su un piano orizzontale: N = mg, a = 0', () => {
    const s = risolvi(scena([suolo(), blocco('A', 2, { x: 0, y: 0.1 })]));
    expect(s.valida).toBe(true);
    expectVicino(una(s, 'A', 'normale').vettore.y, 2 * G);
    expect(acc(s, 'A')).toEqual({ x: 0, y: 0 });
    expect(una(s, 'A', 'peso').esattezza).toBe('esatta');
  });

  it('2: piano inclinato liscio: a = g sin θ, N = mg cos θ', () => {
    const th = Math.PI / 6;
    const s = risolvi(scena([piano('p', th), blocco('A', 2, sulPiano(th, 2, 0.2), 0.4, 0.2, th)]));
    expect(s.valida).toBe(true);
    expectVicino(modulo(acc(s, 'A')), G * Math.sin(th));
    expectVicino(acc(s, 'A').x, -G * Math.sin(th) * Math.cos(th));
    expectVicino(modulo(una(s, 'A', 'normale').vettore), 2 * G * Math.cos(th));
  });

  it('3: piano con attrito: fermo con μs ≥ tan θ (f = mg sin θ), altrimenti a = g(sin θ − μk cos θ)', () => {
    const th = Math.PI / 6;
    const fermo = risolvi(
      scena([piano('p', th, 5, ruvido(0.6, 0.5)), blocco('A', 3, sulPiano(th, 2, 0.2), 0.4, 0.2, th)]),
    );
    expect(fermo.valida).toBe(true);
    expect(acc(fermo, 'A')).toEqual({ x: 0, y: 0 });
    expectVicino(modulo(una(fermo, 'A', 'attrito_statico').vettore), 3 * G * Math.sin(th));

    const scivola = risolvi(
      scena([piano('p', th, 5, ruvido(0.4, 0.3)), blocco('A', 3, sulPiano(th, 2, 0.2), 0.4, 0.2, th)]),
    );
    expect(scivola.valida).toBe(true);
    expectVicino(modulo(acc(scivola, 'A')), G * (Math.sin(th) - 0.3 * Math.cos(th)));
    expectVicino(modulo(una(scivola, 'A', 'attrito_dinamico').vettore), 0.3 * 3 * G * Math.cos(th));
  });

  it('4: forza orizzontale crescente: fermo fino a F = μs mg, poi a = (F − μk mg)/m', () => {
    const m = 2;
    const conF = (F: number) =>
      risolvi(scena([suolo('s', ruvido(0.5, 0.4)), blocco('A', m, { x: 0, y: 0.1 }), forza('F', 'A', F)]));
    for (const F of [0, 3, 9.81 * 0.5 * m * (1 - 1e-12)]) {
      const s = conF(F);
      expect(s.valida).toBe(true);
      expect(acc(s, 'A').x).toBe(0);
      expectVicino(una(s, 'A', 'attrito_statico').vettore.x, -F);
    }
    const F = 15;
    const s = conF(F);
    expectVicino(acc(s, 'A').x, (F - 0.4 * m * G) / m);
    expect(acc(s, 'A').y).toBe(0);
  });

  it('5: macchina di Atwood: a = (m₁ − m₂)g/(m₁ + m₂), T = 2m₁m₂g/(m₁ + m₂)', () => {
    const [m1, m2, R] = [3, 1, 0.1];
    const s = risolvi(
      scena(
        tese([
          carrucola('c', { x: 0, y: 0 }, R),
          punto('A', m1, { x: -R, y: -1 }),
          punto('B', m2, { x: R, y: -1.5 }),
          fune('f', al('A'), al('B'), [{ carrucola: 'c', antiorario: false }], 1),
        ]),
        {
          parametri: {
            scala: 'laboratorio',
            g: G,
            quotaZeroPotenziale: 0,
            assiPiano: 'giu',
            restituzione: 1,
            mezzo: { tipo: 'nessuno', coefficiente: 0 },
          },
        },
      ),
    );
    expect(s.valida).toBe(true);
    const a = ((m1 - m2) * G) / (m1 + m2);
    expectVicino(acc(s, 'A').y, -a);
    expectVicino(acc(s, 'B').y, a);
    expectVicino(una(s, 'A', 'tensione').vettore.y, (2 * m1 * m2 * G) / (m1 + m2));
    expectVicino(una(s, 'B', 'tensione').vettore.y, (2 * m1 * m2 * G) / (m1 + m2));
  });

  describe('6: blocco sul tavolo e massa appesa tramite carrucola', () => {
    const [m1, m2, R, h] = [4, 1, 0.1, 0.2];
    const tavolo = (materiale = ruvido(0, 0)) => [
      { tipo: 'segmento', id: 't', nome: 't', materiale, a: { x: -3, y: 0 }, b: { x: 2, y: 0 } } as Oggetto,
      blocco('A', m1, { x: 0, y: h / 2 }, 0.4, h),
      carrucola('c', { x: 2.2, y: h / 2 - R }, R),
      punto('B', m2, { x: 2.2 + R, y: -1 }),
      fune('f', al('A'), al('B'), [{ carrucola: 'c', antiorario: false }], 1),
    ];
    it('senza attrito: a = m₂g/(m₁ + m₂), T = m₁m₂g/(m₁ + m₂)', () => {
      const s = risolvi(scena(tese(tavolo())));
      expect(s.valida).toBe(true);
      expectVicino(acc(s, 'A').x, (m2 * G) / (m1 + m2));
      expectVicino(acc(s, 'B').y, (-m2 * G) / (m1 + m2));
      expectVicino(una(s, 'A', 'tensione').vettore.x, (m1 * m2 * G) / (m1 + m2));
    });
    it('con attrito che non basta: a = (m₂ − μk m₁)g/(m₁ + m₂)', () => {
      const s = risolvi(scena(tese(tavolo(ruvido(0.2, 0.1)))));
      expect(s.valida).toBe(true);
      expectVicino(acc(s, 'A').x, ((m2 - 0.1 * m1) * G) / (m1 + m2));
    });
    it('con attrito che basta: fermi, T = m₂g, f = m₂g', () => {
      const s = risolvi(scena(tese(tavolo(ruvido(0.3, 0.2)))));
      expect(s.valida).toBe(true);
      expect(acc(s, 'A')).toEqual({ x: 0, y: 0 });
      expectVicino(una(s, 'A', 'tensione').vettore.x, m2 * G);
      expectVicino(una(s, 'A', 'attrito_statico').vettore.x, -m2 * G);
    });
  });

  it('7: due blocchi a contatto spinti da F: forza di contatto F·m₂/(m₁ + m₂)', () => {
    const [m1, m2, F] = [2, 3, 10];
    const s = risolvi(
      scena([
        suolo(),
        blocco('A', m1, { x: 0, y: 0.1 }),
        blocco('B', m2, { x: 0.4, y: 0.1 }),
        forza('F', 'A', F),
      ]),
    );
    expect(s.valida).toBe(true);
    expectVicino(acc(s, 'A').x, F / (m1 + m2));
    expectVicino(acc(s, 'B').x, F / (m1 + m2));
    expectVicino(una(s, 'B', 'normale', 'A').vettore.x, (F * m2) / (m1 + m2));
  });

  describe('8: blocchi sovrapposti con attrito tra loro', () => {
    const [mb, mt, mu] = [4, 1, 0.3];
    const conF = (F: number) =>
      risolvi(
        scena(
          [suolo(), blocco('A', mb, { x: 0, y: 0.1 }), blocco('B', mt, { x: 0, y: 0.3 }), forza('F', 'A', F)],
          {
            coppie: [{ a: 'A', b: 'B', materiale: ruvido(mu, 0.2) }],
          },
        ),
      );
    it('sotto la soglia: accelerazione comune', () => {
      const F = 10;
      const s = conF(F);
      expect(s.valida).toBe(true);
      expectVicino(acc(s, 'A').x, F / (mb + mt));
      expectVicino(acc(s, 'B').x, F / (mb + mt));
      expectVicino(una(s, 'B', 'attrito_statico').vettore.x, (mt * F) / (mb + mt));
    });
    it('sopra la soglia: il blocco sopra scivola', () => {
      const F = 30;
      const s = conF(F);
      expect(s.valida).toBe(true);
      expectVicino(acc(s, 'B').x, 0.2 * G);
      expectVicino(acc(s, 'A').x, (F - 0.2 * mt * G) / mb);
    });
  });

  it('9: fune che si allenta: T = 0 e avviso, nessuna trazione negativa', () => {
    const s = risolvi(
      scena(
        tese([
          suolo(),
          blocco('A', 1, { x: 0, y: 0.1 }),
          blocco('B', 1, { x: 1, y: 0.1 }),
          fune('f', al('A'), al('B'), [], 1),
          forza('F', 'A', 5),
        ]),
      ),
    );
    expect(s.valida).toBe(true);
    expect(s.forze.some((f) => f.tipo === 'tensione')).toBe(false);
    expect(s.avvisi.map((a) => a.tipo)).toContain('fune_allentata');
    expectVicino(acc(s, 'A').x, 5);
    expect(acc(s, 'B').x).toBe(0);
  });

  it('14: componenti sugli assi inclinati lungo il piano', () => {
    const th = Math.PI / 6;
    const s = risolvi(scena([piano('p', th), blocco('A', 2, sulPiano(th, 2, 0.2), 0.4, 0.2, th)]));
    const peso = componenti(una(s, 'A', 'peso').vettore, th);
    expectVicino(peso.x, -2 * G * Math.sin(th));
    expectVicino(peso.y, -2 * G * Math.cos(th));
    const n = componenti(una(s, 'A', 'normale').vettore, th);
    expectVicino(n.y, 2 * G * Math.cos(th));
    expect(Math.abs(n.x)).toBeLessThan(1e-12 * G);
  });

  it('15: trave su tre appoggi: iperstatica, reazioni indeterminate, accelerazioni nulle', () => {
    const s = risolvi(
      scena([
        blocco('T', 6, { x: 0, y: 0.25 }, 4, 0.1),
        blocco('a1', 1, { x: -1.8, y: 0.1 }, 0.2, 0.2, 0, true),
        blocco('a2', 1, { x: 0, y: 0.1 }, 0.2, 0.2, 0, true),
        blocco('a3', 1, { x: 1.8, y: 0.1 }, 0.2, 0.2, 0, true),
      ]),
    );
    expect(s.valida).toBe(true);
    expect(acc(s, 'T')).toEqual({ x: 0, y: 0 });
    const normali = s.forze.filter((f) => f.corpo === 'T' && f.tipo === 'normale');
    expect(normali).toHaveLength(3);
    for (const n of normali) expect(n.esattezza).toBe('indeterminata');
    expectVicino(
      normali.reduce((t, n) => t + n.vettore.y, 0),
      6 * G,
    );
    expect(s.avvisi.map((a) => a.tipo)).toContain('iperstatico');
  });

  it('24: cuneo mobile con un blocco sopra, senza attrito', () => {
    const [M, m, th] = [5, 1, Math.PI / 6];
    const s = risolvi(
      scena([
        suolo(),
        piano('w', th, 3, undefined, true, M),
        blocco('A', m, sulPiano(th, 1.5, 0.2), 0.4, 0.2, th),
      ]),
    );
    expect(s.valida).toBe(true);
    const sin = Math.sin(th);
    const cos = Math.cos(th);
    const A = (m * G * sin * cos) / (M + m * sin * sin);
    const rel = ((M + m) * G * sin) / (M + m * sin * sin);
    // the wedge rises to the right: the block slides down to the left, the wedge goes right
    expectVicino(acc(s, 'w').x, A);
    expectVicino(acc(s, 'w').y, 0);
    expectVicino(acc(s, 'A').x, A - rel * cos);
    expectVicino(acc(s, 'A').y, -rel * sin);
  });

  it('29: residuo sotto la soglia; vincoli incompatibili → non_valida e avviso', () => {
    const buona = risolvi(scena([suolo(), blocco('A', 2, { x: 0, y: 0.1 })]));
    expect(buona.residuo).toBeLessThan(1e-9);
    const corta = risolvi(
      scena([
        suolo(),
        blocco('A', 1, { x: 0, y: 0.1 }),
        blocco('B', 1, { x: 1, y: 0.1 }),
        fune('f', al('A'), al('B'), [], 0.5),
      ]),
    );
    expect(corta.valida).toBe(false);
    expect(corta.avvisi.map((a) => a.tipo)).toContain('fune_troppo_corta');
    for (const f of corta.forze) expect(f.esattezza).toBe('non_valida');
  });
});
