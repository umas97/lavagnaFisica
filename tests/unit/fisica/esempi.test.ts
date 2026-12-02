// The book cases as example boards (SPEC §18.1: «Ogni caso è anche una scena in esempi/»).
// Built with the same builders as the tests, so an example always shows what a test checks.
// `SCRIVI_ESEMPI=1 npx vitest run tests/unit/fisica/esempi.test.ts` rewrites the files; otherwise
// the test checks they are up to date, valid, and solved without warnings of trouble.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { leggiDocumento, nuovoDocumento, serializza } from '../../../src/documento/file';
import type { Documento } from '../../../src/documento/tipi';
import { indice } from '../../../src/fisica/geometria/agganci';
import { percorsoFune } from '../../../src/fisica/geometria/fune';
import { isCorpo, riferimenti, type Oggetto, type Scena } from '../../../src/fisica/modello/scena';
import { risolvi } from '../../../src/fisica/risolvi';
import { energie } from '../../../src/fisica/simulazione/energia';
import { avanza, DT_LABORATORIO } from '../../../src/fisica/simulazione/passo';
import { statoIniziale } from '../../../src/fisica/simulazione/stato';
import { riquadro, unisciRiquadri } from '../../../src/lavagna/forme';
import {
  al,
  blocco,
  carrucola,
  disco,
  forza,
  fune,
  molla,
  piano,
  punto,
  ruvido,
  scena,
  suolo,
  sulPiano,
} from './costruttori';

const TH = Math.PI / 6;
const NOMI: Record<string, string> = {
  suolo: 'Suolo',
  piano_inclinato: 'Piano',
  segmento: 'Tavolo',
  carrucola: 'Carrucola',
  fune: 'Fune',
  forza: 'F',
  molla: 'Molla',
};

/** Ids o1, o2…, names A, B… for bodies (then movable wedges) and «Piano 1» for the rest; ropes taut. */
function normalizza(s: Scena): Scena {
  const mappa = new Map(s.oggetti.map((o, i) => [o.id, `o${i + 1}`]));
  const id = (x: string) => mappa.get(x) ?? x;
  const ag = <T extends { corpo: string | null }>(a: T): T => ({
    ...a,
    corpo: a.corpo === null ? null : id(a.corpo),
  });
  const conteggio = new Map<string, number>();
  let lettera = 0;
  // movable wedges take the letters after the bodies'
  let letteraCuneo = s.oggetti.filter(isCorpo).length;
  const oggetti = s.oggetti.map((o): Oggetto => {
    const n = { ...o, id: id(o.id) } as Oggetto;
    if (isCorpo(n)) n.nome = String.fromCharCode(65 + lettera++);
    else if ('nome' in n && n.tipo !== 'forza') {
      if (n.tipo === 'piano_inclinato' && n.cuneo)
        n.cuneo = { ...n.cuneo, lettera: String.fromCharCode(65 + letteraCuneo++) };
      const c = (conteggio.get(n.tipo) ?? 0) + 1;
      conteggio.set(n.tipo, c);
      n.nome = `${NOMI[n.tipo] ?? n.tipo} ${c}`;
    }
    switch (n.tipo) {
      case 'fune':
        return {
          ...n,
          a: ag(n.a),
          b: ag(n.b),
          percorso: n.percorso.map((p) => ({ ...p, carrucola: id(p.carrucola) })),
        };
      case 'carrucola':
        return { ...n, centro: ag(n.centro) };
      case 'molla':
      case 'asta_rigida':
        return { ...n, a: ag(n.a), b: ag(n.b) };
      case 'forza':
        return { ...n, corpo: id(n.corpo) };
      default:
        return n;
    }
  });
  const ix = indice(oggetti);
  const tese = oggetti.map((o) =>
    o.tipo === 'fune' ? { ...o, lunghezza: percorsoFune(o, ix)!.lunghezza } : o,
  );
  const coppie = s.coppie?.map((c) => ({ ...c, a: id(c.a), b: id(c.b) }));
  return { ...s, oggetti: tese, prossimoId: oggetti.length + 1, ...(coppie ? { coppie } : {}) };
}

type Camera = Documento['vista']['camera'];

/** The view frames the objects, or the region given (a moving body leaves its starting box). */
function documento(titolo: string, s: Scena, camera?: Camera): Documento {
  const sc = normalizza(s);
  const r = unisciRiquadri(sc.oggetti.map((o) => riquadro(o, 100, sc.oggetti)))!;
  const larghezza = Math.max(r.max.x - r.min.x, (r.max.y - r.min.y) * 1.6) * 1.5;
  const base = nuovoDocumento(titolo, new Date('2026-12-01T12:00:00.000Z'));
  return {
    ...base,
    scena: sc,
    vista: {
      camera: camera ?? { centro: { x: (r.min.x + r.max.x) / 2, y: (r.min.y + r.max.y) / 2 }, larghezza },
    },
  };
}

const tavolo = (materiale = ruvido(0, 0)): Oggetto[] => [
  { tipo: 'segmento', id: 't', nome: 't', materiale, a: { x: -3, y: 0 }, b: { x: 2, y: 0 } },
  blocco('A', 4, { x: 0, y: 0.1 }, 0.4, 0.2),
  carrucola('c', { x: 2.2, y: 0 }, 0.1),
  punto('B', 1, { x: 2.3, y: -1 }),
  fune('f', al('A'), al('B'), [{ carrucola: 'c', antiorario: false }], 1),
];

export const ESEMPI: readonly { file: string; titolo: string; scena: Scena; camera?: Camera }[] = [
  {
    file: '01-corpo-sul-piano',
    titolo: 'Corpo fermo su un piano orizzontale',
    scena: scena([suolo(), blocco('A', 2, { x: 0, y: 0.1 })]),
  },
  {
    file: '02-piano-inclinato-liscio',
    titolo: 'Piano inclinato liscio',
    scena: scena([suolo(), piano('p', TH, 3), blocco('A', 2, sulPiano(TH, 2, 0.2), 0.4, 0.2, TH)]),
  },
  {
    file: '03-piano-inclinato-attrito',
    titolo: 'Piano inclinato con attrito',
    scena: scena([
      suolo(),
      piano('p', TH, 3, ruvido(0.4, 0.3)),
      blocco('A', 3, sulPiano(TH, 2, 0.2), 0.4, 0.2, TH),
    ]),
  },
  {
    file: '04-forza-orizzontale',
    titolo: 'Forza orizzontale su un blocco con attrito',
    scena: scena([suolo('s', ruvido(0.5, 0.4)), blocco('A', 2, { x: 0, y: 0.1 }), forza('F', 'A', 15)]),
  },
  {
    file: '05-macchina-di-atwood',
    titolo: 'Macchina di Atwood',
    scena: scena([
      carrucola('c', { x: 0, y: 0 }, 0.1),
      punto('A', 3, { x: -0.1, y: -1 }),
      punto('B', 1, { x: 0.1, y: -1.5 }),
      fune('f', al('A'), al('B'), [{ carrucola: 'c', antiorario: false }], 1),
    ]),
  },
  { file: '06-tavolo-e-massa-appesa', titolo: 'Blocco sul tavolo e massa appesa', scena: scena(tavolo()) },
  {
    file: '06b-tavolo-con-attrito',
    titolo: 'Blocco sul tavolo con attrito e massa appesa',
    scena: scena(tavolo(ruvido(0.2, 0.1))),
  },
  {
    file: '07-blocchi-a-contatto',
    titolo: 'Due blocchi a contatto spinti da una forza',
    scena: scena([
      suolo(),
      blocco('A', 2, { x: 0, y: 0.1 }),
      blocco('B', 3, { x: 0.4, y: 0.1 }),
      forza('F', 'A', 10),
    ]),
  },
  {
    file: '08-blocchi-sovrapposti',
    titolo: 'Blocchi sovrapposti con attrito tra loro',
    scena: scena(
      [suolo(), blocco('A', 4, { x: 0, y: 0.1 }), blocco('B', 1, { x: 0, y: 0.3 }), forza('F', 'A', 30)],
      {
        coppie: [{ a: 'A', b: 'B', materiale: ruvido(0.3, 0.2) }],
      },
    ),
  },
  {
    file: '09-fune-allentata',
    titolo: 'Una fune che non può spingere',
    scena: scena([
      suolo(),
      blocco('A', 1, { x: 0, y: 0.1 }),
      blocco('B', 1, { x: 1, y: 0.1 }),
      fune('f', al('A'), al('B'), [], 1),
      forza('F', 'A', 5),
    ]),
  },
  {
    file: '10-molla-verticale',
    titolo: 'Massa appesa a una molla',
    scena: scena([
      disco('A', 0.5, { x: 0, y: 0.55 }, 0.06),
      blocco('S', 1, { x: 0, y: 1.6 }, 0.8, 0.1, 0, true),
      molla('m', 'S', { x: 0, y: -0.05 }, 'A', 20, 0.5),
    ]),
  },
  {
    file: '11-pendolo',
    titolo: 'Pendolo semplice',
    scena: scena([
      disco('A', 0.5, { x: Math.sin(Math.PI / 6), y: 1.5 - Math.cos(Math.PI / 6) }, 0.05),
      blocco('S', 1, { x: 0, y: 1.55 }, 0.6, 0.1, 0, true),
      fune('f', { corpo: 'S', punto: { x: 0, y: -0.05 } }, al('A'), [], 1),
    ]),
  },
  {
    file: '12-proiettile',
    titolo: 'Lancio di un proiettile',
    scena: scena([
      suolo(),
      disco('A', 0.2, { x: 0, y: 0.05 }, 0.05, {
        x: 6 * Math.cos(Math.PI / 4),
        y: 6 * Math.sin(Math.PI / 4),
      }),
    ]),
    camera: { centro: { x: 1.9, y: 0.8 }, larghezza: 5.5 },
  },
  {
    file: '13-urto-tra-dischi',
    titolo: 'Urto elastico tra due dischi',
    scena: scena([
      suolo(),
      disco('A', 1, { x: -1, y: 0.1 }, 0.1, { x: 1.5, y: 0 }),
      disco('B', 1, { x: 0.5, y: 0.1 }, 0.1),
    ]),
    camera: { centro: { x: 0.2, y: 0.4 }, larghezza: 4 },
  },
  {
    file: '15-trave-su-tre-appoggi',
    titolo: 'Trave su tre appoggi (iperstatica)',
    scena: scena([
      blocco('T', 6, { x: 0, y: 0.25 }, 4, 0.1),
      blocco('a1', 1, { x: -1.8, y: 0.1 }, 0.2, 0.2, 0, true),
      blocco('a2', 1, { x: 0, y: 0.1 }, 0.2, 0.2, 0, true),
      blocco('a3', 1, { x: 1.8, y: 0.1 }, 0.2, 0.2, 0, true),
    ]),
  },
  {
    file: '24-cuneo-mobile',
    titolo: 'Cuneo mobile con un blocco sopra',
    scena: scena([
      suolo(),
      piano('w', TH, 3, undefined, true, 5),
      blocco('A', 1, sulPiano(TH, 1.5, 0.2), 0.4, 0.2, TH),
    ]),
  },
];

describe('esempi/ (SPEC §18.1)', () => {
  for (const e of ESEMPI) {
    it(e.file, () => {
      const doc = documento(e.titolo, e.scena, e.camera);
      const testo = serializza(doc);
      const percorso = resolve(import.meta.dirname, '../../../esempi', `${e.file}.lavagna`);
      if (process.env.SCRIVI_ESEMPI) writeFileSync(percorso, testo);
      expect(existsSync(percorso), 'esempio mancante: SCRIVI_ESEMPI=1').toBe(true);
      expect(readFileSync(percorso, 'utf8')).toBe(testo);
      const letto = leggiDocumento(testo);
      expect(letto.ok, JSON.stringify(letto).slice(0, 400)).toBe(true);
      const sol = risolvi(doc.scena);
      expect(sol.valida).toBe(true);
      expect(sol.avvisi.filter((a) => a.tipo === 'compenetrazione' || a.tipo === 'non_risolto')).toEqual([]);
      for (const o of doc.scena.oggetti)
        for (const r of riferimenti(o)) expect(doc.scena.oggetti.some((x) => x.id === r)).toBe(true);
    });
  }
});

describe('esempi/ nel tempo (18.1.10–13)', () => {
  for (const e of ESEMPI.filter((x) => /^1[0-3]-/.test(x.file))) {
    it(`${e.file}: 3 s senza avvisi, energia conservata`, () => {
      const doc = documento(e.titolo, e.scena, e.camera);
      const s0 = statoIniziale(doc.scena);
      const r = avanza(s0, 3000, DT_LABORATORIO);
      expect(r.fine.esito.ok).toBe(true);
      const e0 = energie(s0).totale;
      const e1 = energie(r.stato).totale;
      expect(Math.abs(e1 - e0)).toBeLessThan(1e-3 * Math.max(Math.abs(e0), 1));
      expect(
        r.stato.scena.oggetti.filter(isCorpo).some((c) => c.velocita.x !== 0 || c.velocita.y !== 0),
      ).toBe(true);
    });
  }
});
