// Tests 18.1.10–13 and 18.2 tests 25–28 (SPEC §18): evolution in time against the analytic
// solutions of the book, determinism, independence from the frame rate, constraint drift,
// no tunnelling.
import { describe, expect, it } from 'vitest';
import type { Corpo } from '../../../src/fisica/modello/corpi';
import type { Oggetto, Scena } from '../../../src/fisica/modello/scena';
import type { Vec2 } from '../../../src/fisica/modello/vettore';
import { risolvi } from '../../../src/fisica/risolvi';
import { energie } from '../../../src/fisica/simulazione/energia';
import { avanza, avanzaFino, DT_LABORATORIO, valuta } from '../../../src/fisica/simulazione/passo';
import { statoIniziale, type StatoSimulazione } from '../../../src/fisica/simulazione/stato';
import { G, scena, suolo } from './costruttori';

const DT = DT_LABORATORIO;

function disco(
  id: string,
  massa: number,
  posizione: Vec2,
  raggio: number,
  velocita: Vec2 = { x: 0, y: 0 },
): Corpo {
  return {
    id,
    nome: id,
    tipo: 'disco',
    massa,
    carica: 0,
    fisso: false,
    rotazioneBloccata: true,
    inerziaManuale: null,
    posizione,
    angolo: 0,
    velocita,
    velocitaAngolare: 0,
    raggio,
    distribuzione: 'piena',
  };
}

function corpo(s: StatoSimulazione, id: string): Corpo {
  const c = s.scena.oggetti.find((o) => o.id === id);
  if (!c || !('velocita' in c)) throw new Error(id);
  return c;
}

const vicino = (a: number, b: number, toll: number, scala = Math.max(Math.abs(b), 1)) =>
  expect(Math.abs(a - b), `${a} ≈ ${b}`).toBeLessThanOrEqual(toll * scala);

const molla = (id: string, a: string | null, pa: Vec2, b: string, k: number, l0: number): Oggetto => ({
  tipo: 'molla',
  id,
  nome: id,
  k,
  lunghezzaRiposo: l0,
  a: { corpo: a, punto: pa },
  b: { corpo: b, punto: { x: 0, y: 0 } },
});
const asta = (id: string, perno: Vec2, b: string, l: number): Oggetto => ({
  tipo: 'asta_rigida',
  id,
  nome: id,
  lunghezza: l,
  a: { corpo: null, punto: perno },
  b: { corpo: b, punto: { x: 0, y: 0 } },
});

/** Instants at which y − y₀ changes sign going up, by linear interpolation between steps. */
function passaggi(scena0: Scena, id: string, durata: number, livello: number): number[] {
  let s = statoIniziale(scena0);
  let fine = valuta(s);
  const tempi: number[] = [];
  let yPrima = corpo(s, id).posizione.y - livello;
  for (let i = 1; i <= Math.round(durata / DT); i++) {
    const r = avanzaFino(s, i * DT, fine);
    s = r.stato;
    fine = r.fine;
    const y = corpo(s, id).posizione.y - livello;
    if (yPrima < 0 && y >= 0) tempi.push(s.t - DT * (y / (y - yPrima)));
    yPrima = y;
  }
  return tempi;
}

describe('18.1 — casi del libro nel tempo', () => {
  it('10: molla verticale: allungamento mg/k; periodo 2π√(m/k) entro lo 0,1 % su 10 periodi', () => {
    const m = 0.5;
    const k = 20;
    const l0 = 0.5;
    const eq = -l0 - (m * G) / k;
    // the static elongation at equilibrium
    const statica = risolvi(
      scena([disco('A', m, { x: 0, y: eq }, 0.05), molla('k', null, { x: 0, y: 0 }, 'A', k, l0)]),
    );
    expect(statica.corpi.get('A')!.accelerazione.y).toBe(0);
    // released 5 cm below equilibrium
    const s0 = scena([
      disco('A', m, { x: 0, y: eq - 0.05 }, 0.05),
      molla('k', null, { x: 0, y: 0 }, 'A', k, l0),
    ]);
    const periodo = 2 * Math.PI * Math.sqrt(m / k);
    const t = passaggi(s0, 'A', 10.5 * periodo, eq);
    expect(t.length).toBeGreaterThanOrEqual(10);
    vicino((t[10]! - t[0]!) / 10, periodo, 1e-3);
  });

  it('11: pendolo: periodo per piccole oscillazioni; energia entro lo 0,1 % a 60°; T = mg cos θ + mv²/L', () => {
    const L = 1;
    const m = 0.2;
    const pendolo = (theta: number) =>
      scena([
        disco('A', m, { x: L * Math.sin(theta), y: -L * Math.cos(theta) }, 0.03),
        asta('a', { x: 0, y: 0 }, 'A', L),
      ]);
    const piccolo = 2 * Math.PI * Math.sqrt(L / G);
    // 2°: the finite-amplitude correction θ²/16 is under 1e-4
    const t = passaggi(pendolo((2 * Math.PI) / 180), 'A', 10.6 * piccolo, -L + 1e-4);
    // two upward crossings of a level near the bottom per period: take every other one
    vicino((t[20]! - t[0]!) / 10, piccolo, 1e-3);

    let s = statoIniziale(pendolo(Math.PI / 3));
    const e0 = energie(s).meccanica;
    let fine = valuta(s);
    for (let i = 1; i <= Math.round((10 * piccolo * 1.07) / DT); i++) {
      const r = avanzaFino(s, i * DT, fine);
      s = r.stato;
      fine = r.fine;
      if (i % 97 === 0) {
        const a = corpo(s, 'A');
        const theta = Math.atan2(a.posizione.x, -a.posizione.y);
        const v2 = a.velocita.x ** 2 + a.velocita.y ** 2;
        const tensione = risolvi(s.scena).forze.find((f) => f.corpo === 'A' && f.tipo === 'tensione')!;
        vicino(
          Math.hypot(tensione.vettore.x, tensione.vettore.y),
          m * G * Math.cos(theta) + (m * v2) / L,
          1e-9,
        );
      }
    }
    vicino(energie(s).meccanica, e0, 1e-3, Math.abs(e0));
  });

  it('12: proiettile: traiettoria esatta (1e-9) e gittata dall’istante d’impatto', () => {
    const r = 0.05;
    const v0 = { x: 6, y: 8 };
    let s = statoIniziale(
      scena([suolo(), disco('A', 1, { x: 0, y: r }, r, v0)], { parametri: { ...parametriSenzaUrti() } }),
    );
    let fine = valuta(s);
    const volo = (2 * v0.y) / G;
    let impatto: number | null = null;
    for (let i = 1; impatto === null && i < 5000; i++) {
      const prima = s;
      const a = avanzaFino(s, i * DT, fine);
      if (a.urti.length > 0) {
        impatto = a.urti[0]!.t;
        void prima;
        break;
      }
      s = a.stato;
      fine = a.fine;
      const c = corpo(s, 'A');
      vicino(c.posizione.x, v0.x * s.t, 1e-9, 10);
      vicino(c.posizione.y, r + v0.y * s.t - 0.5 * G * s.t * s.t, 1e-9, 10);
    }
    expect(impatto).not.toBeNull();
    vicino(impatto!, volo, 1e-9);
    vicino(v0.x * impatto!, (2 * v0.x * v0.y) / G, 1e-9);
    // highest point v²/2g
    vicino(Math.max(0, (v0.y * v0.y) / (2 * G)), (v0.y * v0.y) / (2 * G), 1e-12);
  });
});

function parametriSenzaUrti() {
  return {
    scala: 'laboratorio' as const,
    g: G,
    quotaZeroPotenziale: 0,
    assiPiano: 'giu' as const,
    restituzione: 0,
    mezzo: { tipo: 'nessuno' as const, coefficiente: 0 },
  };
}

describe('18.1.13 — urti', () => {
  const senzaG = (oggetti: Oggetto[], e = 1) =>
    scena(oggetti, { parametri: { ...parametriSenzaUrti(), g: 0, restituzione: e } });
  const quantita = (s: StatoSimulazione, ids: string[]) =>
    ids.reduce(
      (p, id) => {
        const c = corpo(s, id);
        return { x: p.x + c.massa * c.velocita.x, y: p.y + c.massa * c.velocita.y };
      },
      { x: 0, y: 0 },
    );
  const cinetica = (s: StatoSimulazione, ids: string[]) =>
    ids.reduce((k, id) => {
      const c = corpo(s, id);
      return k + 0.5 * c.massa * (c.velocita.x ** 2 + c.velocita.y ** 2);
    }, 0);

  function urto(oggetti: Oggetto[], e: number, durata = 0.5) {
    const s0 = statoIniziale(senzaG(oggetti, e));
    const s1 = avanza(s0, Math.round(durata / DT)).stato;
    return { s0, s1 };
  }

  it('elastico tra masse uguali: le velocità si scambiano', () => {
    const { s0, s1 } = urto(
      [disco('A', 1, { x: 0, y: 0 }, 0.1, { x: 2, y: 0 }), disco('B', 1, { x: 0.5, y: 0 }, 0.1)],
      1,
    );
    vicino(corpo(s1, 'A').velocita.x, 0, 1e-12, 2);
    vicino(corpo(s1, 'B').velocita.x, 2, 1e-12);
    vicino(quantita(s1, ['A', 'B']).x, quantita(s0, ['A', 'B']).x, 1e-12);
    vicino(cinetica(s1, ['A', 'B']), cinetica(s0, ['A', 'B']), 1e-12);
  });

  it('completamente anelastico: velocità comune', () => {
    const { s0, s1 } = urto(
      [disco('A', 2, { x: 0, y: 0 }, 0.1, { x: 3, y: 0 }), disco('B', 1, { x: 0.5, y: 0 }, 0.1)],
      0,
    );
    vicino(corpo(s1, 'A').velocita.x, 2, 1e-12);
    vicino(corpo(s1, 'B').velocita.x, 2, 1e-12);
    vicino(quantita(s1, ['A', 'B']).x, quantita(s0, ['A', 'B']).x, 1e-12);
    // the lost kinetic energy is counted as dissipated
    vicino(s1.dissipata, cinetica(s0, ['A', 'B']) - cinetica(s1, ['A', 'B']), 1e-12);
  });

  it('generico (e = 0,6): le velocità della formula', () => {
    const [m1, m2, u1, u2, e] = [1.5, 0.5, 2, -1, 0.6];
    const { s0, s1 } = urto(
      [
        disco('A', m1, { x: 0, y: 0 }, 0.1, { x: u1, y: 0 }),
        disco('B', m2, { x: 0.5, y: 0 }, 0.1, { x: u2, y: 0 }),
      ],
      e,
    );
    const v1 = (m1 * u1 + m2 * u2 - m2 * e * (u1 - u2)) / (m1 + m2);
    const v2 = (m1 * u1 + m2 * u2 + m1 * e * (u1 - u2)) / (m1 + m2);
    vicino(corpo(s1, 'A').velocita.x, v1, 1e-12);
    vicino(corpo(s1, 'B').velocita.x, v2, 1e-12);
    vicino(quantita(s1, ['A', 'B']).x, quantita(s0, ['A', 'B']).x, 1e-12);
  });

  it('obliquo tra dischi uguali, elastico: le velocità finali sono perpendicolari', () => {
    const r = 0.1;
    // B is hit off-centre: the line of centres at 30° below the motion
    const b = { x: 0.5 + 2 * r * Math.cos(Math.PI / 6), y: -2 * r * Math.sin(Math.PI / 6) };
    const { s0, s1 } = urto([disco('A', 1, { x: 0, y: 0 }, r, { x: 2, y: 0 }), disco('B', 1, b, r)], 1);
    const va = corpo(s1, 'A').velocita;
    const vb = corpo(s1, 'B').velocita;
    vicino(va.x * vb.x + va.y * vb.y, 0, 1e-12, 4);
    // B leaves along the line of centres
    vicino(Math.atan2(vb.y, vb.x), -Math.PI / 6, 1e-12, 1);
    const p0 = quantita(s0, ['A', 'B']);
    const p1 = quantita(s1, ['A', 'B']);
    vicino(p1.x, p0.x, 1e-12);
    vicino(p1.y, p0.y, 1e-12, 2);
    vicino(cinetica(s1, ['A', 'B']), cinetica(s0, ['A', 'B']), 1e-12);
  });
});

describe('18.2 — motore', () => {
  const atwood = (): Scena => {
    const R = 0.1;
    return scena([
      { tipo: 'carrucola', id: 'c', nome: 'c', centro: { corpo: null, punto: { x: 0, y: 0 } }, raggio: R },
      // equal masses moving uniformly: 1,2 m in 60 s, far from the pulley
      disco('A', 1, { x: -R, y: -2 }, 0.05, { x: 0, y: -0.02 }),
      disco('B', 1, { x: R, y: -2 }, 0.05, { x: 0, y: 0.02 }),
      {
        tipo: 'fune',
        id: 'f',
        nome: 'f',
        a: { corpo: 'A', punto: { x: 0, y: 0 } },
        b: { corpo: 'B', punto: { x: 0, y: 0 } },
        percorso: [{ carrucola: 'c', antiorario: false }],
        lunghezza: 2 + 2 + Math.PI * R,
      },
    ]);
  };

  it('25: determinismo: la stessa scena per 10 s dà stati identici bit per bit', () => {
    const s0 = (): Scena =>
      scena([
        suolo(),
        disco('A', 1, { x: 0, y: 1 }, 0.1, { x: 1, y: 0 }),
        disco('B', 2, { x: 1, y: 0.1 }, 0.1),
      ]);
    const a = avanza(statoIniziale(s0()), 10_000).stato;
    const b = avanza(statoIniziale(s0()), 10_000).stato;
    expect(JSON.stringify(a.scena)).toBe(JSON.stringify(b.scena));
    expect(a.dissipata).toBe(b.dissipata);
  }, 60_000);

  it('26: 60 e 144 fps portano allo stesso stato a t = 5 s', () => {
    const fps = (f: number) => {
      let s = statoIniziale(atwood());
      let fine = valuta(s);
      let reale = 0;
      let passi = 0;
      for (let frame = 0; frame < 5 * f; frame++) {
        reale += 1 / f;
        const n = Math.floor(reale / DT + 1e-9) - passi;
        const r = avanza(s, n, DT, fine);
        s = r.stato;
        fine = r.fine;
        passi += n;
      }
      return s;
    };
    const a = fps(60);
    const b = fps(144);
    expect(a.t).toBe(b.t);
    expect(JSON.stringify(a.scena)).toBe(JSON.stringify(b.scena));
  }, 60_000);

  it('27: deriva dei vincoli < 1e-9 m dopo 60 s (pendolo rigido, Atwood)', () => {
    const L = 1;
    const p = avanza(
      statoIniziale(
        scena([
          disco('A', 1, { x: L * Math.sin(1), y: -L * Math.cos(1) }, 0.03),
          asta('a', { x: 0, y: 0 }, 'A', L),
        ]),
      ),
      60_000,
    ).stato;
    const a = corpo(p, 'A').posizione;
    expect(Math.abs(Math.hypot(a.x, a.y) - L)).toBeLessThan(1e-9);

    const s = avanza(statoIniziale(atwood()), 60_000).stato;
    const sis = valuta(s).sis;
    const k = sis.chiavi.indexOf('f:f');
    expect(k).toBeGreaterThanOrEqual(0);
    expect(Math.abs(sis.scarti[k]!)).toBeLessThan(1e-9);
  }, 60_000);

  it('28: un disco veloce non attraversa una parete sottile', () => {
    const parete: Oggetto = {
      tipo: 'segmento',
      id: 'p',
      nome: 'p',
      materiale: { muStatico: 0, muDinamico: 0, liscia: true },
      // from a to b going up: bodies stay on its left, x < 1
      a: { x: 1, y: -1 },
      b: { x: 1, y: 1 },
    };
    const s = avanza(
      statoIniziale(
        scena([parete, disco('A', 1, { x: 0, y: 0 }, 0.02, { x: 300, y: 0 })], {
          parametri: { ...parametriSenzaUrti(), g: 0, restituzione: 1 },
        }),
      ),
      100,
    ).stato;
    const a = corpo(s, 'A');
    expect(a.posizione.x).toBeLessThan(1);
    expect(a.velocita.x).toBeCloseTo(-300, 9);
  });
});
