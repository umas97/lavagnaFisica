// Decision 45: bodies resting on something follow it when it changes.
import { produce, type Draft } from 'immer';
import { describe, expect, it } from 'vitest';
import { contatto } from '../../src/fisica/collisioni/contatti';
import type { Corpo } from '../../src/fisica/modello/corpi';
import type { Oggetto, Scena } from '../../src/fisica/modello/scena';
import { risolvi } from '../../src/fisica/risolvi';
import { sagomaCorpo, superfici } from '../../src/fisica/sistema/assembla';
import { sposta } from '../../src/stato/operazioni';
import { trasporta } from '../../src/stato/trasporta';
import { blocco, piano, punto, scena, suolo, sulPiano } from './fisica/costruttori';

const TH = Math.PI / 6;
const GRADO = Math.PI / 180;

/** Applies an edit the way the store does: the recipe, then the bodies follow. */
function modifica(s: Scena, ricetta: (b: Draft<Scena>) => void): Scena {
  return produce(s, (b) => {
    ricetta(b);
    trasporta(s, b);
  });
}

const trova = <T extends Oggetto = Oggetto>(s: Scena, id: string) => s.oggetti.find((o) => o.id === id) as T;
const corpo = (s: Scena, id: string) => trova<Corpo>(s, id);
const cambia = (id: string, r: (o: Draft<Oggetto>) => void) => (b: Draft<Scena>) => {
  const o = b.oggetti.find((x) => x.id === id);
  if (o) r(o);
};

/** Gap between a body and a fixed surface (or a wedge, as a polygon). */
function gap(s: Scena, idCorpo: string, idAppoggio: string): number {
  const o = trova(s, idAppoggio);
  const sagoma =
    o.tipo === 'piano_inclinato' && o.cuneo
      ? superfici([{ ...o, cuneo: null }])[0]!.sagoma
      : 'massa' in o
        ? sagomaCorpo(o as Corpo)
        : superfici([o])[0]!.sagoma;
  return contatto(sagomaCorpo(corpo(s, idCorpo)), sagoma)!.gap;
}

describe('i corpi appoggiati seguono ciò su cui stanno (decisione 45)', () => {
  it('cambiando l’angolo del piano il punto resta sul pendio, alla stessa frazione', () => {
    const s = scena([piano('p', TH, 3), punto('A', 1, sulPiano(TH, 1.5, 0.1), 0.05)]);
    const d = modifica(
      s,
      cambia('p', (o) => void (o.tipo === 'piano_inclinato' && (o.angolo = 45 * GRADO))),
    );
    const atteso = sulPiano(45 * GRADO, 1.5, 0.1);
    expect(corpo(d, 'A').posizione.x).toBeCloseTo(atteso.x, 12);
    expect(corpo(d, 'A').posizione.y).toBeCloseTo(atteso.y, 12);
    expect(Math.abs(gap(d, 'A', 'p'))).toBeLessThan(1e-12);
  });

  it('il blocco ruota con il pendio e resta a metà quando il piano si allunga', () => {
    const s = scena([piano('p', TH, 3), blocco('A', 1, sulPiano(TH, 1.5, 0.2), 0.4, 0.2, TH)]);
    const d = modifica(
      s,
      cambia('p', (o) => {
        if (o.tipo !== 'piano_inclinato') return;
        o.angolo = 20 * GRADO;
        o.lunghezza = 6;
      }),
    );
    const atteso = sulPiano(20 * GRADO, 3, 0.2);
    expect(corpo(d, 'A').posizione.x).toBeCloseTo(atteso.x, 12);
    expect(corpo(d, 'A').posizione.y).toBeCloseTo(atteso.y, 12);
    expect(corpo(d, 'A').angolo).toBeCloseTo(20 * GRADO, 12);
    expect(Math.abs(gap(d, 'A', 'p'))).toBeLessThan(1e-12);
    // and the solver sees the contact: N = mg cos 20°
    const n = risolvi(d).forze.find((f) => f.tipo === 'normale' && f.corpo === 'A')!;
    expect(Math.hypot(n.vettore.x, n.vettore.y)).toBeCloseTo(9.81 * Math.cos(20 * GRADO), 9);
  });

  it('girando il piano verso sinistra il blocco resta sul pendio', () => {
    const s = scena([piano('p', TH, 3), blocco('A', 1, sulPiano(TH, 1, 0.2), 0.4, 0.2, TH)]);
    const d = modifica(
      s,
      cambia('p', (o) => void (o.tipo === 'piano_inclinato' && (o.verso = 'sinistra'))),
    );
    const a = corpo(d, 'A');
    expect(a.posizione.x).toBeLessThan(0);
    expect(Math.abs(gap(d, 'A', 'p'))).toBeLessThan(1e-12);
  });

  it('spostando il piano il blocco si sposta con lui', () => {
    const s = scena([piano('p', TH, 3), blocco('A', 1, sulPiano(TH, 1.5, 0.2), 0.4, 0.2, TH)]);
    const d = modifica(s, (b) => sposta(b, ['p'], { x: 2, y: -1 }));
    expect(corpo(d, 'A').posizione.x).toBeCloseTo(corpo(s, 'A').posizione.x + 2, 12);
    expect(corpo(d, 'A').posizione.y).toBeCloseTo(corpo(s, 'A').posizione.y - 1, 12);
    expect(corpo(d, 'A').angolo).toBeCloseTo(TH, 12);
  });

  it('il cuneo mobile porta il blocco, e il blocco porta quello che ha sopra', () => {
    const s = scena([
      suolo(),
      piano('w', TH, 3, undefined, true, 5),
      blocco('A', 1, sulPiano(TH, 1.5, 0.2), 0.4, 0.2, TH),
    ]);
    // a second block on top of A, flat on A's top face
    const a = corpo(s, 'A');
    const n = { x: -Math.sin(TH), y: Math.cos(TH) };
    const sopra = blocco(
      'B',
      1,
      { x: a.posizione.x + 0.2 * n.x, y: a.posizione.y + 0.2 * n.y },
      0.2,
      0.2,
      TH,
    );
    const s2 = { ...s, oggetti: [...s.oggetti, sopra] };
    const d = modifica(s2, (b) => sposta(b, ['w'], { x: 1, y: 0 }));
    expect(corpo(d, 'A').posizione.x).toBeCloseTo(a.posizione.x + 1, 12);
    expect(corpo(d, 'B').posizione.x).toBeCloseTo(sopra.posizione.x + 1, 12);
  });

  it('un blocco accanto a un altro non viene trascinato con lui', () => {
    const s = scena([suolo(), blocco('A', 1, { x: 0, y: 0.1 }), blocco('B', 1, { x: 0.4, y: 0.1 })]);
    const d = modifica(s, (b) => sposta(b, ['A'], { x: -1, y: 0 }));
    expect(corpo(d, 'B')).toBe(corpo(s, 'B'));
  });

  it('alzando il suolo i corpi appoggiati salgono; quelli staccati no', () => {
    const s = scena([suolo(), blocco('A', 1, { x: 0, y: 0.1 }), punto('B', 1, { x: 2, y: 1 })]);
    const d = modifica(
      s,
      cambia('s', (o) => void (o.tipo === 'suolo' && (o.quota = 0.5))),
    );
    expect(corpo(d, 'A').posizione.y).toBeCloseTo(0.6, 12);
    expect(corpo(d, 'B')).toBe(corpo(s, 'B'));
  });

  it('un corpo spostato insieme al piano non viene spostato due volte', () => {
    const s = scena([piano('p', TH, 3), blocco('A', 1, sulPiano(TH, 1.5, 0.2), 0.4, 0.2, TH)]);
    const d = modifica(s, (b) => sposta(b, ['p', 'A'], { x: 1, y: 0 }));
    expect(corpo(d, 'A').posizione.x).toBeCloseTo(corpo(s, 'A').posizione.x + 1, 12);
  });

  it('cambiare il nome o il materiale del piano non tocca il blocco', () => {
    const s = scena([piano('p', TH, 3), blocco('A', 1, sulPiano(TH, 1.5, 0.2), 0.4, 0.2, TH)]);
    const d = modifica(
      s,
      cambia('p', (o) => void ('nome' in o && (o.nome = 'Rampa'))),
    );
    expect(corpo(d, 'A')).toBe(corpo(s, 'A'));
  });

  it('i corpi fissi restano dove sono', () => {
    const s = scena([suolo(), blocco('A', 1, { x: 0, y: 0.1 }, 0.4, 0.2, 0, true)]);
    const d = modifica(
      s,
      cambia('s', (o) => void (o.tipo === 'suolo' && (o.quota = 1))),
    );
    expect(corpo(d, 'A')).toBe(corpo(s, 'A'));
  });
});
