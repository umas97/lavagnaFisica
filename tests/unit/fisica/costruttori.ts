// Builders of physics scenes for the book cases (SPEC §18.1). Geometry is placed exactly: bodies
// touch their surfaces with zero gap, like after the board's snapping.
import type { Aggancio, Fune } from '../../../src/fisica/modello/collegamenti';
import type { Corpo } from '../../../src/fisica/modello/corpi';
import type { Oggetto, Scena } from '../../../src/fisica/modello/scena';
import type { Materiale } from '../../../src/fisica/modello/superfici';
import type { Vec2 } from '../../../src/fisica/modello/vettore';

export const G = 9.81;
export const LISCIO: Materiale = { muStatico: 0, muDinamico: 0, liscia: true };
export const ruvido = (muStatico: number, muDinamico: number): Materiale => ({
  muStatico,
  muDinamico,
  liscia: false,
});

export function scena(oggetti: Oggetto[], extra: Partial<Scena> = {}): Scena {
  return {
    oggetti,
    parametri: {
      scala: 'laboratorio',
      g: G,
      quotaZeroPotenziale: 0,
      assiPiano: 'giu',
      restituzione: 1,
      mezzo: { tipo: 'nessuno', coefficiente: 0 },
    },
    prossimoId: 1000,
    ...extra,
  };
}

function base(id: string, massa: number, posizione: Vec2, angolo = 0) {
  return {
    id,
    nome: id,
    massa,
    carica: 0,
    fisso: false,
    rotazioneBloccata: true,
    inerziaManuale: null,
    posizione,
    angolo,
    velocita: { x: 0, y: 0 },
    velocitaAngolare: 0,
  };
}

export function blocco(
  id: string,
  massa: number,
  posizione: Vec2,
  l = 0.4,
  h = 0.2,
  angolo = 0,
  fisso = false,
): Corpo {
  return { ...base(id, massa, posizione, angolo), tipo: 'blocco', larghezza: l, altezza: h, fisso };
}

export function punto(id: string, massa: number, posizione: Vec2, r = 0.05): Corpo {
  return { ...base(id, massa, posizione), tipo: 'punto', raggioGrafico: r };
}

export function suolo(id = 's', materiale: Materiale = LISCIO, quota = 0): Oggetto {
  return { tipo: 'suolo', id, nome: id, materiale, quota };
}

export function piano(
  id: string,
  angolo: number,
  lunghezza = 5,
  materiale: Materiale = LISCIO,
  mobile = false,
  massa = 1,
): Oggetto {
  return {
    tipo: 'piano_inclinato',
    id,
    nome: id,
    materiale,
    posizione: { x: 0, y: 0 },
    angolo,
    lunghezza,
    verso: 'destra',
    // a movable wedge takes its id as its letter, like blocco() takes it as its name
    cuneo: mobile ? { massa, lettera: id } : null,
  };
}

/** Centre of a block of height h resting at distance d along a plane of angle θ from its foot at the origin. */
export function sulPiano(theta: number, d: number, h: number): Vec2 {
  return {
    x: d * Math.cos(theta) - (h / 2) * Math.sin(theta),
    y: d * Math.sin(theta) + (h / 2) * Math.cos(theta),
  };
}

export const al = (corpo: string): Aggancio => ({ corpo, punto: { x: 0, y: 0 } });

export function carrucola(id: string, centro: Vec2, raggio: number): Oggetto {
  return { tipo: 'carrucola', id, nome: id, centro: { corpo: null, punto: centro }, raggio };
}

export function fune(
  id: string,
  a: Aggancio,
  b: Aggancio,
  percorso: Fune['percorso'],
  lunghezza: number,
): Oggetto {
  return { tipo: 'fune', id, nome: id, a, b, percorso, lunghezza };
}

export function disco(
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

export const molla = (id: string, a: string | null, pa: Vec2, b: string, k: number, l0: number): Oggetto => ({
  tipo: 'molla',
  id,
  nome: id,
  k,
  lunghezzaRiposo: l0,
  a: { corpo: a, punto: pa },
  b: { corpo: b, punto: { x: 0, y: 0 } },
});
export const asta = (id: string, perno: Vec2, b: string, l: number): Oggetto => ({
  tipo: 'asta_rigida',
  id,
  nome: id,
  lunghezza: l,
  a: { corpo: null, punto: perno },
  b: { corpo: b, punto: { x: 0, y: 0 } },
});

export function forza(id: string, corpo: string, modulo: number, angolo = 0): Oggetto {
  return { tipo: 'forza', id, nome: id, corpo, modulo, angolo };
}

/** Relative closeness, as the spec asks (SPEC §18.1: 1e-9 in statics). */
export function vicino(a: number, b: number, toll = 1e-9, scala = Math.max(Math.abs(b), 1)): boolean {
  return Math.abs(a - b) <= toll * scala;
}
