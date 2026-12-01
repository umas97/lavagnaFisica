// Camera and adaptive grid of the board (SPEC §9.1).
import { describe, expect, it } from 'vitest';
import {
  cameraDaVista,
  inquadra,
  LARGHEZZA_MAX,
  LARGHEZZA_MIN,
  larghezzaVisibile,
  mondoASchermo,
  ridimensiona,
  schermoAMondo,
  trascina,
  vistaDaCamera,
  zoomIntorno,
} from '../../src/lavagna/camera';
import { agganciaA, barraDiScala, eForte, griglia, linee, passo125 } from '../../src/lavagna/griglia';

const cam = cameraDaVista({ centro: { x: 0, y: 0 }, larghezza: 10 }, 1000, 600);

describe('camera', () => {
  it('converte mondo ↔ schermo con y verso l’alto', () => {
    expect(mondoASchermo(cam, { x: 0, y: 0 })).toEqual({ x: 500, y: 300 });
    expect(mondoASchermo(cam, { x: 1, y: 1 })).toEqual({ x: 600, y: 200 });
    expect(schermoAMondo(cam, { x: 600, y: 200 })).toEqual({ x: 1, y: 1 });
  });

  it('il pan sposta il contenuto insieme al dito', () => {
    const dopo = trascina(cam, 100, 50);
    expect(mondoASchermo(dopo, { x: 0, y: 0 })).toEqual({ x: 600, y: 350 });
  });

  it('lo zoom tiene fermo il punto sotto il cursore', () => {
    const s = { x: 730, y: 120 };
    const prima = schermoAMondo(cam, s);
    const dopo = zoomIntorno(cam, s, 3.7);
    const p = mondoASchermo(dopo, prima);
    expect(p.x).toBeCloseTo(s.x, 9);
    expect(p.y).toBeCloseTo(s.y, 9);
    expect(larghezzaVisibile(dopo)).toBeCloseTo(10 / 3.7, 12);
  });

  it('lo zoom resta tra 0,1 mm e 10¹³ m di larghezza', () => {
    expect(larghezzaVisibile(zoomIntorno(cam, { x: 0, y: 0 }, 1e30))).toBeCloseTo(LARGHEZZA_MIN, 15);
    expect(larghezzaVisibile(zoomIntorno(cam, { x: 0, y: 0 }, 1e-30))).toBeCloseTo(LARGHEZZA_MAX, -3);
  });

  it('mantiene il dettaglio lontano dall’origine (scala del Sistema solare)', () => {
    const lontana = cameraDaVista({ centro: { x: 1.496e11, y: 0 }, larghezza: 1e3 }, 1000, 600);
    const p = { x: 1.496e11 + 0.25, y: 0.5 };
    const s = mondoASchermo(lontana, p);
    expect(s.x).toBeCloseTo(500.25, 3);
    expect(schermoAMondo(lontana, s).x).toBeCloseTo(p.x, 3);
  });

  it('ridimensionando la vista non si sposta né cambia scala', () => {
    const p = { x: -2.5, y: 1.25 };
    const prima = mondoASchermo(cam, p);
    const dopo = ridimensiona(cam, 700, 900);
    expect(dopo.scala).toBe(cam.scala);
    const s = mondoASchermo(dopo, p);
    expect(s.x).toBeCloseTo(prima.x, 9);
    expect(s.y).toBeCloseTo(prima.y, 9);
  });

  it('vista ↔ camera senza perdite', () => {
    const v = { centro: { x: 3, y: -2 }, larghezza: 42 };
    expect(vistaDaCamera(cameraDaVista(v, 800, 400))).toEqual(v);
  });

  it('«Inquadra tutto» contiene il riquadro con il margine', () => {
    const r = { min: { x: 100, y: 5 }, max: { x: 120, y: 15 } };
    const c = inquadra(cam, r, 50);
    const a = mondoASchermo(c, r.min);
    const b = mondoASchermo(c, r.max);
    expect(a.x).toBeGreaterThanOrEqual(50 - 1e-9);
    expect(b.x).toBeLessThanOrEqual(950 + 1e-9);
    expect(b.y).toBeGreaterThanOrEqual(50 - 1e-9);
    expect(a.y).toBeLessThanOrEqual(550 + 1e-9);
  });
});

describe('griglia', () => {
  it('passi 1-2-5', () => {
    expect(passo125(0.13)).toBe(0.2);
    expect(passo125(0.2)).toBe(0.2);
    expect(passo125(3)).toBe(5);
    expect(passo125(5.01)).toBe(10);
    expect(passo125(7e10)).toBe(1e11);
    expect(passo125(1.2e-5)).toBe(2e-5);
  });

  it('il passo minore è almeno 24 px e le linee forti cadono sulle potenze di 10', () => {
    for (const scala of [1e-9, 0.37, 1, 24, 100, 333, 1e6]) {
      const g = griglia(scala);
      expect(g.passo * scala).toBeGreaterThanOrEqual(24 * (1 - 1e-9));
      expect(g.passo * scala).toBeLessThan(24 * 2.5 + 1e-9);
      expect(Math.log10(g.passoForte) % 1).toBeCloseTo(0, 9);
      expect(g.passoForte).toBeGreaterThan(g.passo);
    }
  });

  it('elenca le linee e riconosce quelle forti', () => {
    expect(linee(-0.5, 1.1, 0.5)).toEqual([-1, 0, 1, 2]);
    expect(eForte(10, 0.1, 1)).toBe(true);
    expect(eForte(4, 0.2, 1)).toBe(false);
    expect(eForte(5, 0.2, 1)).toBe(true);
  });

  it('barra di scala e aggancio', () => {
    const b = barraDiScala(100);
    expect(b.lunghezza).toBe(1);
    expect(b.px).toBe(100);
    expect(agganciaA(0.29, 0.1)).toBe(0.3);
    expect(agganciaA(-1.26, 0.5)).toBe(-1.5);
  });
});
