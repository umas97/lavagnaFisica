// Scenes for the document tests: one with every object type, and a realistic 20-object board
// (SPEC §12.4, test 32).
import type { Corpo } from '../../src/fisica/modello/corpi';
import type { Oggetto, Scena } from '../../src/fisica/modello/scena';
import { nuovoDocumento } from '../../src/documento/file';
import type { Documento } from '../../src/documento/tipi';

const MATERIALE = { muStatico: 0.4, muDinamico: 0.3, liscia: false };

function corpo<T extends Corpo['tipo']>(tipo: T, id: string, nome: string, x: number, y: number) {
  return {
    tipo,
    id,
    nome,
    massa: 2,
    carica: 0,
    fisso: false,
    rotazioneBloccata: true,
    inerziaManuale: null,
    posizione: { x, y },
    angolo: 0,
    velocita: { x: 0, y: 0 },
    velocitaAngolare: 0,
  };
}

/** One object of each of the 13 types, with awkward values (negative, tiny, non-round). */
export function oggettiDiOgniTipo(): Oggetto[] {
  return [
    { ...corpo('punto', 'o1', 'A', 0.1, 2.5), raggioGrafico: 0.05, carica: -1.6e-19 },
    { ...corpo('blocco', 'o2', 'B', -1.25, 0.25), larghezza: 0.5, altezza: 0.5, angolo: Math.PI / 6 },
    { ...corpo('disco', 'o3', 'C', 3, 0.3), raggio: 0.3, distribuzione: 'sfera_cava', inerziaManuale: 0.12 },
    { ...corpo('asta', 'o4', 'D', 5, 1), lunghezza: 1.2, fisso: true, rotazioneBloccata: false },
    {
      ...corpo('poligono', 'o5', 'E', 7, 1),
      vertici: [
        { x: -0.2, y: -0.1 },
        { x: 0.2, y: -0.1 },
        { x: 0, y: 1 / 3 },
      ],
      velocita: { x: 1.1, y: -2.2e-7 },
      velocitaAngolare: 0.5,
    },
    { tipo: 'suolo', id: 'o6', nome: 'suolo', materiale: MATERIALE, quota: 0 },
    {
      tipo: 'piano_inclinato',
      id: 'o7',
      nome: 'piano',
      materiale: { muStatico: 0, muDinamico: 0, liscia: true },
      posizione: { x: -3, y: 0 },
      angolo: (30 * Math.PI) / 180,
      lunghezza: 2,
      verso: 'sinistra',
      cuneo: { massa: 5, lettera: 'W' },
    },
    {
      tipo: 'parete',
      id: 'o8',
      nome: 'parete',
      materiale: MATERIALE,
      posizione: { x: 10, y: 0 },
      altezza: 3,
      lato: 'sinistra',
    },
    {
      tipo: 'segmento',
      id: 'o9',
      nome: 'segmento',
      materiale: MATERIALE,
      a: { x: 0, y: 4 },
      b: { x: 2, y: 4.5 },
    },
    {
      tipo: 'guida_circolare',
      id: 'o10',
      nome: 'guida',
      materiale: MATERIALE,
      centro: { x: 12, y: 2 },
      raggio: 1.5,
      inizio: -Math.PI / 2,
      fine: (3 * Math.PI) / 2,
      interna: true,
    },
    {
      tipo: 'testo',
      id: 'o11',
      posizione: { x: 0, y: 6 },
      testo: 'Forza $F = ma$ — «àèìòù»',
      dimensione: 18,
    },
    {
      tipo: 'tratto',
      id: 'o12',
      punti: [
        { x: 1, y: 1 },
        { x: 1.1, y: 1.05 },
        { x: 1.2, y: 1.2 },
      ],
      spessore: 3,
      colore: 'rosso',
    },
    { tipo: 'freccia', id: 'o13', da: { x: 0, y: 0 }, a: { x: 1, y: 1 }, colore: 'accento' },
    {
      tipo: 'forza',
      id: 'o14',
      nome: 'F',
      corpo: 'o1',
      modulo: 10,
      angolo: 0,
      intervallo: { da: 0, a: 0.5 },
    },
  ];
}

export function scenaCompleta(): Scena {
  return {
    oggetti: oggettiDiOgniTipo(),
    parametri: {
      scala: 'laboratorio',
      g: 9.81,
      quotaZeroPotenziale: -0.5,
      assiPiano: 'su',
      restituzione: 0.8,
      mezzo: { tipo: 'lineare', coefficiente: 0.1 },
    },
    prossimoId: 15,
    coppie: [{ a: 'o1', b: 'o6', materiale: MATERIALE, restituzione: 0.5 }],
  };
}

/** A typical class board with 20 objects: bodies, surfaces and a few short annotations. */
export function scenaDiVentiOggetti(): Scena {
  const oggetti: Oggetto[] = [
    { tipo: 'suolo', id: 'o1', nome: 'suolo', materiale: MATERIALE, quota: 0 },
    {
      tipo: 'piano_inclinato',
      id: 'o2',
      nome: 'piano 1',
      materiale: MATERIALE,
      posizione: { x: -4, y: 0 },
      angolo: Math.PI / 6,
      lunghezza: 3,
      verso: 'destra',
      cuneo: null,
    },
    {
      tipo: 'piano_inclinato',
      id: 'o3',
      nome: 'piano 2',
      materiale: MATERIALE,
      posizione: { x: 4, y: 0 },
      angolo: Math.PI / 4,
      lunghezza: 2.5,
      verso: 'sinistra',
      cuneo: null,
    },
    {
      tipo: 'parete',
      id: 'o4',
      nome: 'parete',
      materiale: MATERIALE,
      posizione: { x: 8, y: 0 },
      altezza: 3,
      lato: 'sinistra',
    },
  ];
  const nomi = 'ABCDEFGHIJKL';
  for (let i = 0; i < 12; i++) {
    const x = -6 + i * 1.1;
    const id = `o${5 + i}`;
    const nome = nomi[i] ?? 'X';
    if (i % 3 === 0)
      oggetti.push({
        ...corpo('blocco', id, nome, x, 0.25),
        larghezza: 0.5,
        altezza: 0.5,
        massa: 1 + i * 0.5,
      });
    else if (i % 3 === 1)
      oggetti.push({ ...corpo('disco', id, nome, x, 0.2), raggio: 0.2, distribuzione: 'piena' });
    else oggetti.push({ ...corpo('punto', id, nome, x, 1.5), raggioGrafico: 0.08, massa: 0.25 });
  }
  oggetti.push(
    {
      tipo: 'testo',
      id: 'o17',
      posizione: { x: -6, y: 4 },
      testo: 'Calcola $a$ e la normale $N$.',
      dimensione: 20,
    },
    { tipo: 'freccia', id: 'o18', da: { x: -2, y: 3 }, a: { x: -1, y: 2 }, colore: 'accento' },
    {
      tipo: 'tratto',
      id: 'o19',
      punti: Array.from({ length: 12 }, (_, k) => ({ x: 2 + k * 0.1, y: 3 + Math.sin(k / 2) * 0.2 })),
      spessore: 3,
      colore: 'blu',
    },
    {
      tipo: 'tratto',
      id: 'o20',
      punti: Array.from({ length: 8 }, (_, k) => ({ x: -3 + k * 0.15, y: 5 - k * 0.05 })),
      spessore: 3,
      colore: 'rosso',
    },
  );
  return {
    oggetti,
    parametri: {
      scala: 'laboratorio',
      g: 9.81,
      quotaZeroPotenziale: 0,
      assiPiano: 'giu',
      restituzione: 1,
      mezzo: { tipo: 'nessuno', coefficiente: 0 },
    },
    prossimoId: 21,
  };
}

export function documentoCon(scena: Scena, titolo = 'Prova'): Documento {
  const documento = nuovoDocumento(titolo, new Date('2026-12-01T10:00:00.000Z'));
  return { ...documento, scena, vista: { camera: { centro: { x: 1.5, y: -0.25 }, larghezza: 14 } } };
}
