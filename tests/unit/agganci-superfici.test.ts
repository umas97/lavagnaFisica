// Links hung on surfaces: the end stays on the surface when it changes, the solver treats a fixed
// surface as the world, and the magnet of the link tools picks corners, outlines and bodies.
import { describe, expect, it } from 'vitest';
import { indice, puntoAggancio } from '../../src/fisica/geometria/agganci';
import type { Aggancio } from '../../src/fisica/modello/collegamenti';
import type { Oggetto } from '../../src/fisica/modello/scena';
import { risolvi } from '../../src/fisica/risolvi';
import { calamita } from '../../src/lavagna/calamita';
import { al, blocco, carrucola, fune, LISCIO, piano, punto, scena, suolo } from './fisica/costruttori';

const GRADO = Math.PI / 180;
const su = (id: string, x: number, y: number): Aggancio => ({ corpo: id, punto: { x, y } });
const dove = (oggetti: Oggetto[], a: Aggancio) => puntoAggancio(indice(oggetti), a)!;
const parete = (id: string, x: number, altezza: number): Oggetto => ({
  tipo: 'parete',
  id,
  nome: id,
  materiale: LISCIO,
  posizione: { x, y: 0 },
  altezza,
  lato: 'destra',
});
const soffitto = (id: string, y: number): Oggetto => ({
  tipo: 'segmento',
  id,
  nome: id,
  materiale: LISCIO,
  a: { x: 1, y },
  b: { x: -1, y },
});

describe('agganci sulle superfici', () => {
  it('la carrucola in cima al piano resta in cima quando cambiano angolo, lunghezza e verso', () => {
    const p = piano('p', 30 * GRADO, 2) as Oggetto & { tipo: 'piano_inclinato' };
    const cima = su('p', 1, 1);
    const prima = dove([p], cima);
    expect(prima.x).toBeCloseTo(2 * Math.cos(30 * GRADO), 12);
    expect(prima.y).toBeCloseTo(2 * Math.sin(30 * GRADO), 12);
    const dopo = dove([{ ...p, angolo: 45 * GRADO, lunghezza: 3, verso: 'sinistra' }], cima);
    expect(dopo.x).toBeCloseTo(-3 * Math.cos(45 * GRADO), 12);
    expect(dopo.y).toBeCloseTo(3 * Math.sin(45 * GRADO), 12);
  });

  it('l’estremo sulla parete la segue quando si sposta e si alza', () => {
    const w = parete('w', 1, 2) as Oggetto & { tipo: 'parete' };
    const cima = su('w', 0, 1);
    expect(dove([{ ...w, posizione: { x: 4, y: 1 }, altezza: 3 }], cima)).toEqual({ x: 4, y: 4 });
  });

  it('l’estremo sul suolo lo segue quando cambia quota', () => {
    const s = suolo('s') as Oggetto & { tipo: 'suolo' };
    expect(dove([{ ...s, quota: -2 }], su('s', 3, 0))).toEqual({ x: 3, y: -2 });
  });

  it('per il solutore una superficie fissa è il mondo: corpo appeso al soffitto, T = P', () => {
    const s = scena([
      soffitto('c', 2),
      punto('A', 2, { x: 0, y: 1 }),
      fune('f', su('c', 0.5, 0), al('A'), [], 1),
    ]);
    const sol = risolvi(s);
    expect(sol.valida).toBe(true);
    const t = sol.forze.find((f) => f.tipo === 'tensione')!;
    expect(t.corpo).toBe('A');
    expect(t.vettore.y).toBeCloseTo(2 * 9.81, 9);
    expect(sol.corpi.get('A')!.accelerazione.y).toBeCloseTo(0, 9);
  });

  it('una carrucola sulla superficie fa da carrucola fissa (macchina di Atwood)', () => {
    const s = scena([
      soffitto('c', 3),
      {
        ...(carrucola('k', { x: 0, y: 0 }, 0.2) as Oggetto & { tipo: 'carrucola' }),
        centro: su('c', 0.5, 0.25),
      },
      punto('A', 1, { x: -0.2, y: 1 }),
      punto('B', 3, { x: 0.2, y: 1 }),
      fune('f', al('A'), al('B'), [{ carrucola: 'k', antiorario: false }], 3 + 0.2 * Math.PI),
    ]);
    const sol = risolvi(s);
    expect(sol.valida).toBe(true);
    // the pulley centre is at (0, 2.5): a = (m₂ − m₁)g/(m₁ + m₂) = g/2
    expect(sol.corpi.get('A')!.accelerazione.y).toBeCloseTo(9.81 / 2, 9);
  });
});

describe('calamita degli strumenti di collegamento', () => {
  const p = piano('p', 30 * GRADO, 2);
  const cima = { x: 2 * Math.cos(30 * GRADO), y: 2 * Math.sin(30 * GRADO) };
  // 100 px per metre
  const scala = 100;

  it('vicino alla cima del piano prende lo spigolo', () => {
    const c = calamita([p], { x: cima.x + 0.1, y: cima.y + 0.05 }, scala)!;
    expect(c.su).toBe('p');
    expect(c.aggancio.punto.x).toBeCloseTo(1, 12);
    expect(c.aggancio.punto.y).toBeCloseTo(1, 12);
  });

  it('a metà del pendio prende il punto più vicino del bordo', () => {
    const c = calamita([p], { x: Math.cos(30 * GRADO), y: Math.sin(30 * GRADO) + 0.1 }, scala)!;
    expect(c.su).toBe('p');
    // on the slope: the distance from the slope line is zero
    expect(c.punto.y - Math.tan(30 * GRADO) * c.punto.x).toBeCloseTo(0, 12);
  });

  it('sopra un corpo appoggiato vince il corpo, nel baricentro', () => {
    const b = blocco('A', 1, { x: 0, y: 0.25 }, 0.5, 0.5);
    const c = calamita([suolo('s'), b], { x: 0.1, y: 0.02 }, scala)!;
    expect(c.su).toBe('A');
    expect(c.aggancio).toEqual({ corpo: 'A', punto: { x: 0, y: 0 } });
  });

  it('lontano da tutto non aggancia niente', () => {
    expect(calamita([p], { x: 5, y: 5 }, scala)).toBeNull();
  });
});
