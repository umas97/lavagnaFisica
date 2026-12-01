// New objects placed from the palette (SPEC §6, §9.2), with their default parameters.
//
// Defaults confirmed by the teacher (STATO.md decision 35), all editable afterwards: sizes are given
// in "units" of the current view, the power of ten closest to a tenth of the visible width, so a
// new block is visible whatever the zoom (1 unit = 1 m on a 10 m wide view).
import type { Draft } from 'immer';
import type { Annotazione } from '../fisica/modello/annotazioni';
import type { Corpo } from '../fisica/modello/corpi';
import { isCorpo, type Oggetto, type Scena } from '../fisica/modello/scena';
import type { Materiale, Superficie } from '../fisica/modello/superfici';
import type { Vec2 } from '../fisica/modello/vettore';
import { t, type ChiaveTesto } from '../i18n';

export const TIPI_PALETTA = [
  'punto',
  'blocco',
  'disco',
  'asta',
  'suolo',
  'piano_inclinato',
  'parete',
  'segmento',
  'guida_circolare',
  'freccia',
] as const;
export type TipoPaletta = (typeof TIPI_PALETTA)[number];

/** Power of ten closest to a tenth of the visible width: the size unit of new objects. */
export function unitaDiScala(larghezzaVisibile: number): number {
  return 10 ** Math.round(Math.log10(larghezzaVisibile / 10));
}

/** Mass of an inclined plane when it becomes a movable wedge, kg. */
export const MASSA_CUNEO = 5;

const materialeDefault = (): Materiale => ({ muStatico: 0.5, muDinamico: 0.3, liscia: true });

/** Next short id ("o1", "o2"…, STATO.md decision 15). Mutates the counter in the draft. */
export function nuovoId(scena: Draft<Scena>): string {
  const id = `o${scena.prossimoId}`;
  scena.prossimoId += 1;
  return id;
}

/** A, B, …, Z, AA, AB, …: the first letter name not used by a body or a movable wedge. */
export function nomeCorpoLibero(oggetti: readonly Oggetto[]): string {
  const usati = new Set(
    oggetti.map((o) => (isCorpo(o) ? o.nome : o.tipo === 'piano_inclinato' ? o.cuneo?.lettera : undefined)),
  );
  for (let n = 0; ; n++) {
    let nome = '';
    let k = n;
    do {
      nome = String.fromCharCode(65 + (k % 26)) + nome;
      k = Math.floor(k / 26) - 1;
    } while (k >= 0);
    if (!usati.has(nome)) return nome;
  }
}

/** "Piano 1", "Piano 2"…: surfaces are named by kind, numbered when there are several. */
function nomeSuperficie(oggetti: readonly Oggetto[], tipo: Superficie['tipo']): string {
  const base = t(`oggetto.${tipo}` as ChiaveTesto);
  const usati = new Set(oggetti.map((o) => ('nome' in o ? o.nome : '')));
  for (let n = 1; ; n++) {
    const nome = `${base} ${n}`;
    if (!usati.has(nome)) return nome;
  }
}

function corpoBase(id: string, nome: string, posizione: Vec2) {
  return {
    id,
    nome,
    posizione,
    angolo: 0,
    velocita: { x: 0, y: 0 },
    velocitaAngolare: 0,
    massa: 1,
    carica: 0,
    fisso: false,
    rotazioneBloccata: true,
    inerziaManuale: null,
  };
}

/**
 * Builds a new object of kind `tipo` at world point `p` and appends it to the scene draft.
 * Returns its id.
 */
export function aggiungiOggetto(scena: Draft<Scena>, tipo: TipoPaletta, p: Vec2, u: number): string {
  const id = nuovoId(scena);
  const oggetti = scena.oggetti as Oggetto[];
  let nuovo: Corpo | Superficie | Annotazione;
  switch (tipo) {
    case 'punto':
      nuovo = { ...corpoBase(id, nomeCorpoLibero(oggetti), p), tipo, raggioGrafico: 0.1 * u };
      break;
    case 'blocco':
      nuovo = { ...corpoBase(id, nomeCorpoLibero(oggetti), p), tipo, larghezza: 0.6 * u, altezza: 0.4 * u };
      break;
    case 'disco':
      nuovo = {
        ...corpoBase(id, nomeCorpoLibero(oggetti), p),
        tipo,
        raggio: 0.3 * u,
        distribuzione: 'piena',
      };
      break;
    case 'asta':
      nuovo = { ...corpoBase(id, nomeCorpoLibero(oggetti), p), tipo, lunghezza: 1.5 * u };
      break;
    case 'suolo':
      nuovo = { id, tipo, nome: nomeSuperficie(oggetti, tipo), materiale: materialeDefault(), quota: p.y };
      break;
    case 'piano_inclinato':
      nuovo = {
        id,
        tipo,
        nome: nomeSuperficie(oggetti, tipo),
        materiale: materialeDefault(),
        posizione: p,
        angolo: Math.PI / 6,
        lunghezza: 3 * u,
        verso: 'destra',
        cuneo: null,
      };
      break;
    case 'parete':
      nuovo = {
        id,
        tipo,
        nome: nomeSuperficie(oggetti, tipo),
        materiale: materialeDefault(),
        posizione: p,
        altezza: 2 * u,
        lato: 'destra',
      };
      break;
    case 'segmento':
      nuovo = {
        id,
        tipo,
        nome: nomeSuperficie(oggetti, tipo),
        materiale: materialeDefault(),
        a: { x: p.x - u, y: p.y },
        b: { x: p.x + u, y: p.y },
      };
      break;
    case 'guida_circolare':
      nuovo = {
        id,
        tipo,
        nome: nomeSuperficie(oggetti, tipo),
        materiale: materialeDefault(),
        centro: p,
        raggio: u,
        inizio: 0,
        fine: 2 * Math.PI,
        interna: true,
      };
      break;
    case 'freccia':
      nuovo = { id, tipo, da: p, a: { x: p.x + u, y: p.y }, colore: 'testo' };
      break;
  }
  oggetti.push(nuovo);
  return id;
}
