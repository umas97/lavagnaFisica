// Objects on the board (SPEC §6, §9.3): names, ids, picking, moving, duplicating, pasting.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { isCorpo, scenaVuota, type Oggetto, type Scena } from '../../src/fisica/modello/scena';
import { distanzaPx, dentroRiquadro, riquadro, trasla, verticiPiano } from '../../src/lavagna/forme';
import { spostaManiglia, type ChiaveManiglia } from '../../src/lavagna/maniglie';
import { aggiungiOggetto, nomeCorpoLibero, TIPI_PALETTA, unitaDiScala } from '../../src/stato/nuoviOggetti';
import { copia, duplica, elimina, incolla, riordina, sposta } from '../../src/stato/operazioni';
import { leggiOggetto, nuovoDocumento } from '../../src/documento/file';

const SCALA = 100; // px per m

function con(...tipi: (typeof TIPI_PALETTA)[number][]): Scena {
  return produce(scenaVuota(), (s) => {
    tipi.forEach((tipo, i) => aggiungiOggetto(s, tipo, { x: i * 3, y: 0 }, 1));
  });
}

describe('nuovi oggetti', () => {
  it('ogni tipo della tavolozza produce un oggetto valido per lo schema del file', () => {
    const scena = con(...TIPI_PALETTA);
    expect(scena.oggetti.map((o) => o.tipo)).toEqual([...TIPI_PALETTA]);
    const esito = leggiOggetto({ ...nuovoDocumento('', new Date()), scena });
    expect(esito.ok).toBe(true);
  });

  it('i corpi si chiamano A, B, C… e riusano le lettere libere; gli id sono progressivi', () => {
    const scena = con('blocco', 'disco', 'suolo', 'punto');
    expect(scena.oggetti.filter(isCorpo).map((c) => c.nome)).toEqual(['A', 'B', 'C']);
    expect(scena.oggetti.map((o) => o.id)).toEqual(['o1', 'o2', 'o3', 'o4']);
    const senzaB = produce(scena, (s) => elimina(s, ['o2']));
    expect(nomeCorpoLibero(senzaB.oggetti)).toBe('B');
  });

  it('il piano nasce fisso e senza massa; da cuneo mobile la sua lettera non va a un corpo', () => {
    const scena = con('blocco', 'piano_inclinato');
    const piano = scena.oggetti[1]!;
    expect(piano).toMatchObject({ tipo: 'piano_inclinato', cuneo: null });
    expect('massa' in piano).toBe(false);
    const mobile = produce(scena, (s) => {
      const p = s.oggetti[1]!;
      if (p.tipo === 'piano_inclinato')
        p.cuneo = { massa: 5, lettera: nomeCorpoLibero(s.oggetti as Oggetto[]) };
    });
    expect(mobile.oggetti[1]).toMatchObject({ cuneo: { lettera: 'B' } });
    expect(nomeCorpoLibero(mobile.oggetti)).toBe('C');
  });

  it('dopo la Z vengono AA, AB…', () => {
    const molti = produce(scenaVuota(), (s) => {
      for (let i = 0; i < 28; i++) aggiungiOggetto(s, 'punto', { x: i, y: 0 }, 1);
    });
    expect(
      molti.oggetti
        .filter(isCorpo)
        .slice(24)
        .map((c) => c.nome),
    ).toEqual(['Y', 'Z', 'AA', 'AB']);
  });

  it('le dimensioni seguono lo zoom per potenze di dieci', () => {
    expect(unitaDiScala(10)).toBe(1);
    expect(unitaDiScala(12)).toBe(1);
    expect(unitaDiScala(1e9)).toBe(1e8);
    expect(unitaDiScala(0.05)).toBeCloseTo(0.01, 15);
  });
});

describe('presa e riquadri', () => {
  const [blocco, , suolo, piano] = con('blocco', 'disco', 'suolo', 'piano_inclinato').oggetti as Oggetto[];

  it('un punto dentro il blocco è a distanza 0, uno fuori a distanza in pixel', () => {
    if (!blocco) throw new Error();
    expect(distanzaPx(blocco, { x: 0.1, y: 0.1 }, SCALA)).toBe(0);
    // the block is 0.6 × 0.4 m: its right side is at x = 0.3
    expect(distanzaPx(blocco, { x: 0.4, y: 0 }, SCALA)).toBeCloseTo(10, 9);
  });

  it('il suolo si prende vicino alla sua linea, non in tutto il semipiano', () => {
    if (!suolo) throw new Error();
    expect(distanzaPx(suolo, { x: 100, y: -0.05 }, SCALA)).toBeCloseTo(5, 9);
    expect(distanzaPx(suolo, { x: 0, y: -3 }, SCALA)).toBeCloseTo(300, 9);
    expect(riquadro(suolo, SCALA)).toBeNull();
  });

  it('il piano inclinato a 30° lungo 3 m: vertici e selezione col rettangolo', () => {
    if (piano?.tipo !== 'piano_inclinato') throw new Error();
    const [piede, cima, retto] = verticiPiano(piano);
    expect(cima.y - piede.y).toBeCloseTo(1.5, 12);
    expect(retto.x - piede.x).toBeCloseTo(3 * Math.cos(Math.PI / 6), 12);
    expect(dentroRiquadro(piano, { min: { x: 8, y: -1 }, max: { x: 12, y: 2 } }, SCALA)).toBe(true);
    expect(dentroRiquadro(piano, { min: { x: 8, y: -1 }, max: { x: 10, y: 2 } }, SCALA)).toBe(false);
  });
});

describe('operazioni sulla selezione', () => {
  it('sposta trasla ogni tipo di oggetto', () => {
    const scena = con(...TIPI_PALETTA);
    const ids = scena.oggetti.map((o) => o.id);
    const dopo = produce(scena, (s) => sposta(s, ids, { x: 1, y: 2 }));
    for (let i = 0; i < scena.oggetti.length; i++) {
      const a = riquadro(scena.oggetti[i]!, SCALA);
      const b = riquadro(dopo.oggetti[i]!, SCALA);
      if (!a || !b) continue;
      expect(b.min.x - a.min.x).toBeCloseTo(1, 12);
      expect(b.min.y - a.min.y).toBeCloseTo(2, 12);
    }
    const suolo = dopo.oggetti.find((o) => o.tipo === 'suolo');
    expect(suolo?.tipo === 'suolo' && suolo.quota).toBe(2);
  });

  it('duplica: id nuovi, lettere libere, copia spostata; l’originale resta', () => {
    const scena = con('blocco', 'suolo');
    let nuovi: string[] = [];
    const dopo = produce(scena, (s) => {
      nuovi = duplica(s, ['o1', 'o2'], { x: 0.5, y: 0 });
    });
    expect(nuovi).toEqual(['o3', 'o4']);
    const b = dopo.oggetti.find((o) => o.id === 'o3');
    expect(b && isCorpo(b) && b.nome).toBe('B');
    expect(b && isCorpo(b) && b.posizione).toEqual({ x: 0.5, y: 0 });
    expect(dopo.oggetti[0]).toBe(scena.oggetti[0]);
  });

  it('incolla da un’altra lavagna rinumera gli id', () => {
    const altra = con('disco', 'disco');
    const appunti = copia(altra, ['o1', 'o2']);
    const qui = con('blocco');
    const dopo = produce(qui, (s) => void incolla(s, appunti, { x: 0, y: 0 }));
    expect(dopo.oggetti.map((o) => o.id)).toEqual(['o1', 'o2', 'o3']);
    expect(dopo.oggetti.filter(isCorpo).map((c) => c.nome)).toEqual(['A', 'B', 'C']);
    expect(dopo.prossimoId).toBe(4);
  });

  it('porta davanti e dietro cambia l’ordine di disegno', () => {
    const scena = con('blocco', 'disco', 'punto');
    expect(produce(scena, (s) => riordina(s, ['o1'], 'davanti')).oggetti.map((o) => o.id)).toEqual([
      'o2',
      'o3',
      'o1',
    ]);
    expect(produce(scena, (s) => riordina(s, ['o3'], 'dietro')).oggetti.map((o) => o.id)).toEqual([
      'o3',
      'o1',
      'o2',
    ]);
  });

  it('trasla un tratto a mano libera punto per punto', () => {
    const t: Oggetto = {
      tipo: 'tratto',
      id: 'o1',
      punti: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      spessore: 3,
      colore: 'blu',
    };
    trasla(t, { x: 2, y: -1 });
    expect(t.tipo === 'tratto' && t.punti).toEqual([
      { x: 2, y: -1 },
      { x: 3, y: 0 },
    ]);
  });
});

describe('maniglie di forma (SPEC §9.3)', () => {
  const muovi = (tipo: (typeof TIPI_PALETTA)[number], chiave: ChiaveManiglia, q: { x: number; y: number }) =>
    produce(con(tipo), (s) => spostaManiglia(s.oggetti[0]!, chiave, q, 0.01)).oggetti[0]!;

  it('l’angolo del blocco ridimensiona simmetricamente rispetto al centro', () => {
    const b = muovi('blocco', 'angolo', { x: 1, y: -0.25 });
    expect(b.tipo === 'blocco' && [b.larghezza, b.altezza]).toEqual([2, 0.5]);
  });

  it('la cima del piano inclinato fissa lunghezza, angolo e verso', () => {
    const p = muovi('piano_inclinato', 'cima', { x: -3, y: Math.sqrt(3) });
    if (p.tipo !== 'piano_inclinato') throw new Error();
    expect(p.verso).toBe('sinistra');
    expect(p.angolo).toBeCloseTo(Math.PI / 6, 12);
    expect(p.lunghezza).toBeCloseTo(Math.sqrt(12), 12);
    // never flat nor vertical: the schema wants 0 < θ < 90°
    const piatto = muovi('piano_inclinato', 'cima', { x: 2, y: -1 });
    expect(piatto.tipo === 'piano_inclinato' && piatto.angolo).toBeGreaterThan(0);
  });

  it('gli estremi di un segmento non coincidono mai', () => {
    const s = muovi('segmento', 'b', { x: -1, y: 0 });
    if (s.tipo !== 'segmento') throw new Error();
    expect(Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)).toBeGreaterThanOrEqual(0.01);
  });

  it('raggio del disco, lunghezza dell’asta, altezza della parete, punta della freccia', () => {
    const d = muovi('disco', 'raggio', { x: 0.3, y: 0.4 });
    expect(d.tipo === 'disco' && d.raggio).toBeCloseTo(0.5, 12);
    const a = muovi('asta', 'estremo', { x: 2, y: 5 });
    expect(a.tipo === 'asta' && a.lunghezza).toBeCloseTo(4, 12);
    const w = muovi('parete', 'cima', { x: 9, y: 3.5 });
    expect(w.tipo === 'parete' && w.altezza).toBe(3.5);
    const f = muovi('freccia', 'b', { x: 0, y: 2 });
    expect(f.tipo === 'freccia' && f.a).toEqual({ x: 0, y: 2 });
  });
});
