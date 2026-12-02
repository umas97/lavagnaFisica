// Events of the evolution in time (SPEC §7.4, §7.5): slipping → sticking, a rope snapping taut,
// simultaneous impacts in sequence (Newton's cradle), step forces, drag, the energy balance, a
// movable wedge. Each one against its analytic value.
import { describe, expect, it } from 'vitest';
import type { Corpo } from '../../../src/fisica/modello/corpi';
import type { Oggetto, ParametriScena } from '../../../src/fisica/modello/scena';
import type { Vec2 } from '../../../src/fisica/modello/vettore';
import { energie } from '../../../src/fisica/simulazione/energia';
import { avanza, DT_LABORATORIO, valuta } from '../../../src/fisica/simulazione/passo';
import { statoIniziale, type StatoSimulazione } from '../../../src/fisica/simulazione/stato';
import { al, blocco, disco, forza, fune, G, piano, ruvido, scena, suolo, sulPiano } from './costruttori';

const DT = DT_LABORATORIO;
const passi = (s: number) => Math.round(s / DT);

function corpo(s: StatoSimulazione, id: string): Corpo {
  const c = s.scena.oggetti.find((o) => o.id === id);
  if (!c || !('velocita' in c)) throw new Error(id);
  return c;
}
const vicino = (a: number, b: number, toll: number, scala = Math.max(Math.abs(b), 1)) =>
  expect(Math.abs(a - b), `${a} ≈ ${b}`).toBeLessThanOrEqual(toll * scala);

const PARAMETRI: ParametriScena = {
  scala: 'laboratorio',
  g: G,
  quotaZeroPotenziale: 0,
  assiPiano: 'giu',
  restituzione: 1,
  mezzo: { tipo: 'nessuno', coefficiente: 0 },
};
const con = (oggetti: Oggetto[], p: Partial<ParametriScena> = {}) =>
  statoIniziale(scena(oggetti, { parametri: { ...PARAMETRI, ...p } }));

function conVelocita(c: Corpo, v: Vec2): Corpo {
  return { ...c, velocita: v };
}

function pallina(id: string, x: number, r: number, v = 0): Corpo {
  return {
    id,
    nome: id,
    tipo: 'disco',
    massa: 1,
    carica: 0,
    fisso: false,
    rotazioneBloccata: true,
    inerziaManuale: null,
    posizione: { x, y: 0 },
    angolo: 0,
    velocita: { x: v, y: 0 },
    velocitaAngolare: 0,
    raggio: r,
    distribuzione: 'piena',
  };
}

describe('eventi nel tempo', () => {
  it('l’attrito ferma il blocco in d = v²/(2 μk g) e poi resta fermo', () => {
    const mu = 0.3;
    const v0 = 3;
    const s = avanza(
      con([suolo('s', ruvido(0.4, mu)), conVelocita(blocco('A', 2, { x: 0, y: 0.1 }), { x: v0, y: 0 })]),
      passi(2),
    ).stato;
    const a = corpo(s, 'A');
    vicino(a.posizione.x, (v0 * v0) / (2 * mu * G), 1e-9);
    expect(a.velocita.x).toBe(0);
    // the kinetic energy went into friction (constant force, linear velocity: the trapezoid is exact)
    vicino(s.dissipata, 0.5 * 2 * v0 * v0, 1e-9);
  });

  it('un blocco sul piano scabro (μs ≥ tan θ) resta fermo per sempre', () => {
    const th = Math.PI / 6;
    const s0 = con([piano('p', th, 5, ruvido(0.7, 0.5)), blocco('A', 1, sulPiano(th, 2, 0.2), 0.4, 0.2, th)]);
    const s = avanza(s0, passi(1)).stato;
    expect(corpo(s, 'A').posizione).toEqual(corpo(s0, 'A').posizione);
  });

  it('la fune che si tende dà uno strattone anelastico (decisione 50)', () => {
    // A falls freely for 0,3 m, then the rope (hung on the ceiling) stops it at once
    const s0 = con([
      pallina('A', 0, 0.05),
      {
        tipo: 'fune',
        id: 'f',
        nome: 'f',
        a: { corpo: null, punto: { x: 0, y: 1 } },
        b: { corpo: 'A', punto: { x: 0, y: 0 } },
        percorso: [],
        lunghezza: 1.3,
      },
    ]);
    const prima = Math.sqrt(2 * G * 0.3);
    const s = avanza(s0, passi(0.5)).stato;
    expect(corpo(s, 'A').velocita.y).toBe(0);
    vicino(corpo(s, 'A').posizione.y, -0.3, 1e-9);
    vicino(s.dissipata, 0.5 * prima * prima, 1e-9);
  });

  it('culla di Newton: urti simultanei in sequenza, parte solo l’ultima pallina', () => {
    const r = 0.1;
    const s = avanza(
      con([pallina('A', -0.5, r, 2), pallina('B', 0, r), pallina('C', 2 * r, r), pallina('D', 4 * r, r)], {
        g: 0,
      }),
      passi(0.5),
    ).stato;
    for (const id of ['A', 'B', 'C']) vicino(corpo(s, id).velocita.x, 0, 1e-12, 2);
    vicino(corpo(s, 'D').velocita.x, 2, 1e-12);
  });

  it('forza a gradini: impulso F·Δt = m·Δv esatto', () => {
    const f: Oggetto = {
      ...(forza('F', 'A', 10) as Oggetto & { tipo: 'forza' }),
      intervallo: { da: 0.1, a: 0.35 },
    };
    const s = avanza(con([pallina('A', 0, 0.05), f], { g: 0 }), passi(0.5)).stato;
    vicino(corpo(s, 'A').velocita.x, (10 * 0.25) / 1, 1e-12);
    // x = ½a(0,25)² + v·(0,5 − 0,35)
    vicino(corpo(s, 'A').posizione.x, 0.5 * 10 * 0.25 ** 2 + 2.5 * 0.15, 1e-12);
    vicino(s.lavoro, 0.5 * 2.5 * 2.5, 1e-12);
  });

  it('resistenza lineare: v = v₀ e^(−bt/m); l’energia persa è la dissipata', () => {
    const b = 0.5;
    const s0 = con([pallina('A', 0, 0.05, 4)], { g: 0, mezzo: { tipo: 'lineare', coefficiente: b } });
    const s = avanza(s0, passi(2)).stato;
    vicino(corpo(s, 'A').velocita.x, 4 * Math.exp(-b * 2), 1e-6);
    vicino(energie(s).totale, energie(s0).totale, 1e-6);
  });

  it('resistenza quadratica: v = v₀ / (1 + c v₀ t / m)', () => {
    const c = 0.2;
    const s = avanza(
      con([pallina('A', 0, 0.05, 4)], { g: 0, mezzo: { tipo: 'quadratica', coefficiente: c } }),
      passi(2),
    ).stato;
    vicino(corpo(s, 'A').velocita.x, 4 / (1 + c * 4 * 2), 1e-6);
  });

  it('bilancio: blocco che scivola sul piano scabro e arriva sul suolo; il totale non cambia', () => {
    const th = Math.PI / 6;
    const s0 = con(
      [
        piano('p', th, 3, ruvido(0.2, 0.2)),
        suolo('s', ruvido(0.2, 0.2)),
        blocco('A', 1, sulPiano(th, 2, 0.2), 0.4, 0.2, th),
      ],
      {
        restituzione: 0,
      },
    );
    const e0 = energie(s0);
    const s = avanza(s0, passi(3)).stato;
    vicino(energie(s).totale, e0.totale, 1e-6, Math.abs(e0.meccanica));
    expect(s.dissipata).toBeGreaterThan(0);
  });

  it('cuneo mobile liscio: la quantità di moto orizzontale resta zero', () => {
    const th = Math.PI / 6;
    const s = avanza(
      con([
        suolo(),
        piano('p', th, 3, ruvido(0, 0), true, 4),
        blocco('A', 1, sulPiano(th, 2, 0.2), 0.4, 0.2, th),
      ]),
      passi(0.3),
    ).stato;
    const vc = s.velocitaCunei.get('p')!;
    const va = corpo(s, 'A').velocita;
    expect(va.x).toBeLessThan(0);
    vicino(4 * vc.x + 1 * va.x, 0, 1e-12);
  });

  it('pendolo con la fune a 90°: la fune resta tesa per tutta l’oscillazione, senza strattoni', () => {
    // a taut rope on a curved path ends each step a hair short: that is not slack (an event,
    // a bisection and a jerk at every step of the swing up), only a real loss of tension is
    const s0 = statoIniziale(
      scena([
        disco('A', 0.5, { x: 1, y: 1.5 }, 0.05),
        fune('f', { corpo: null, punto: { x: 0, y: 1.5 } }, al('A'), [], 1),
      ]),
    );
    let s = s0;
    let fine = valuta(s);
    let eventi = 0;
    for (let i = 0; i < 2500; i++) {
      const r = avanza(s, 1, DT_LABORATORIO, fine);
      if (!r.fine.sis.chiavi.includes('f:f')) eventi++;
      s = r.stato;
      fine = r.fine;
    }
    expect(eventi).toBe(0);
    expect(Math.abs(energie(s).totale - energie(s0).totale)).toBeLessThan(1e-4 * G * 0.5);
  });
});
