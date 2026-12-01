// New links, pulleys and applied forces (SPEC §6.3, §6.4, §9.2). PROVISIONAL defaults, to confirm
// with the teacher: spring k = 50 N/m at its rest length when drawn; applied force 10 N
// horizontal; pulley radius 0.15 units of the view.
import type { Draft } from 'immer';
import type { Aggancio, Collegamento, Passaggio } from '../fisica/modello/collegamenti';
import type { Oggetto, Scena } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { t, type ChiaveTesto } from '../i18n';
import { nuovoId } from './nuoviOggetti';

/** Drawn by dragging from one end to the other. */
export const TIPI_LEGAME = ['fune', 'molla', 'asta_rigida'] as const;
export type TipoLegame = (typeof TIPI_LEGAME)[number];

export const K_DEFAULT = 50;
export const FORZA_DEFAULT = 10;

function nomeLibero(oggetti: readonly Oggetto[], tipo: Collegamento['tipo']): string {
  const base = t(`oggetto.${tipo}` as ChiaveTesto);
  const usati = new Set(oggetti.map((o) => ('nome' in o ? o.nome : '')));
  for (let n = 1; ; n++) if (!usati.has(`${base} ${n}`)) return `${base} ${n}`;
}

/** F, F2, F3…: the label of the arrow reads F, F₂, F₃. */
function nomeForza(oggetti: readonly Oggetto[]): string {
  const usati = new Set(oggetti.filter((o) => o.tipo === 'forza').map((o) => (o as { nome: string }).nome));
  if (!usati.has('F')) return 'F';
  for (let n = 2; ; n++) if (!usati.has(`F${n}`)) return `F${n}`;
}

export function aggiungiCarrucola(scena: Draft<Scena>, centro: Aggancio, raggio: number): string {
  const id = nuovoId(scena);
  const oggetti = scena.oggetti as Oggetto[];
  oggetti.push({ tipo: 'carrucola', id, nome: nomeLibero(oggetti, 'carrucola'), centro, raggio });
  return id;
}

export function aggiungiForza(scena: Draft<Scena>, corpo: string): string {
  const id = nuovoId(scena);
  const oggetti = scena.oggetti as Oggetto[];
  oggetti.push({ tipo: 'forza', id, nome: nomeForza(oggetti), corpo, modulo: FORZA_DEFAULT, angolo: 0 });
  return id;
}

/**
 * A rope, spring or rod between two attachments. Lengths are the current ones: the rope is taut,
 * the spring at rest, the rod as long as drawn (src/stato/tendi.ts keeps ropes and rods so).
 */
export function aggiungiLegame(
  scena: Draft<Scena>,
  tipo: TipoLegame,
  a: Aggancio,
  b: Aggancio,
  lunghezza: number,
  percorso: Passaggio[] = [],
): string {
  const id = nuovoId(scena);
  const oggetti = scena.oggetti as Oggetto[];
  const nome = nomeLibero(oggetti, tipo);
  const l = Math.max(lunghezza, Number.MIN_VALUE);
  if (tipo === 'fune') oggetti.push({ tipo, id, nome, a, b, percorso, lunghezza: l });
  else if (tipo === 'molla') oggetti.push({ tipo, id, nome, a, b, k: K_DEFAULT, lunghezzaRiposo: lunghezza });
  else oggetti.push({ tipo, id, nome, a, b, lunghezza: l });
  return id;
}

/** Whether going a → p → b turns left (counter-clockwise) around p. */
export function giraAntiorario(a: Vec2, p: Vec2, b: Vec2): boolean {
  return (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x) > 0;
}
