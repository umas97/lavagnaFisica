// Quantities in time for the graphs (SPEC §8.4): any scalar quantity or component, of a body or
// of the system, read from the recording of the simulation. Positions and velocities come straight
// from the frames; accelerations from the exact solver on the frame's state (never from finite
// differences); energies from the same functions as the energy bars.
import { isCorpo } from '../modello/scena';
import { risolvi } from '../risolvi';
import { energie } from './energia';
import type { Registro } from './registro';
import { istante } from './stato';

export const GRANDEZZE_CORPO = ['x', 'y', 'vx', 'vy', 'v', 'ax', 'ay', 'a', 'K'] as const;
export type GrandezzaCorpo = (typeof GRANDEZZE_CORPO)[number];
export const GRANDEZZE_SISTEMA = [
  'cinetica',
  'gravitazionale',
  'elastica',
  'meccanica',
  'dissipata',
  'totale',
] as const;
export type GrandezzaSistema = (typeof GRANDEZZE_SISTEMA)[number];

export type Serie =
  | { readonly corpo: string; readonly grandezza: GrandezzaCorpo }
  | { readonly corpo: null; readonly grandezza: GrandezzaSistema };

/** The physical dimension of a series (for the unit and the axis). */
export function dimensioneDi(s: Serie): 'lunghezza' | 'velocita' | 'accelerazione' | 'energia' {
  switch (s.grandezza) {
    case 'x':
    case 'y':
      return 'lunghezza';
    case 'vx':
    case 'vy':
    case 'v':
      return 'velocita';
    case 'ax':
    case 'ay':
    case 'a':
      return 'accelerazione';
    default:
      return 'energia';
  }
}

export const chiaveSerie = (s: Serie) => `${s.corpo ?? '·'}:${s.grandezza}`;

/** Value of a series in frame i of the recording. */
export function valore(registro: Registro, i: number, s: Serie): number {
  if (s.corpo === null) return energie(registro.stato(i))[s.grandezza];
  const p = registro.posizione(i, s.corpo);
  const v = registro.velocita(i, s.corpo);
  if (!p || !v) return NaN;
  switch (s.grandezza) {
    case 'x':
      return p.x;
    case 'y':
      return p.y;
    case 'vx':
      return v.x;
    case 'vy':
      return v.y;
    case 'v':
      return Math.hypot(v.x, v.y);
    case 'K': {
      const o = registro.iniziale.oggetti.find((x) => x.id === s.corpo);
      const m = o && isCorpo(o) ? o.massa : o?.tipo === 'piano_inclinato' && o.cuneo ? o.cuneo.massa : 0;
      return 0.5 * m * (v.x * v.x + v.y * v.y);
    }
    default: {
      const stato = registro.stato(i);
      const sol = risolvi(stato.scena, istante(stato));
      const a = sol.corpi.get(s.corpo)?.accelerazione;
      if (!a || !sol.valida) return NaN;
      return s.grandezza === 'ax' ? a.x : s.grandezza === 'ay' ? a.y : Math.hypot(a.x, a.y);
    }
  }
}

/**
 * The series of a recording, computed once per frame: a new frame only adds its values; going
 * back in time and starting again (which truncates the recording) starts over.
 */
export class CalcoloSerie {
  private tempi: number[] = [];
  private readonly valori = new Map<string, number[]>();

  constructor(private readonly registro: Registro) {}

  /**
   * Keeps the cached frames that are still in the recording: the oldest ones dropped when it is
   * full, the future dropped when it restarted from a past instant. The simulation is
   * deterministic, so a frame with the same time is the same frame.
   */
  private allinea(): void {
    const r = this.registro;
    if (r.length === 0) {
      this.taglia(0, 0);
      return;
    }
    const via = this.tempi.indexOf(r.tempo(0));
    if (via < 0) {
      this.taglia(0, 0);
      return;
    }
    let fine = this.tempi.length;
    while (fine > via && (fine - via > r.length || r.tempo(fine - via - 1) !== this.tempi[fine - 1])) fine--;
    this.taglia(via, fine);
  }

  private taglia(da: number, a: number): void {
    if (da === 0 && a === this.tempi.length) return;
    this.tempi = this.tempi.slice(da, a);
    for (const [k, v] of this.valori) this.valori.set(k, v.slice(da, a));
  }

  /** Times and values of the given series up to the last recorded frame. */
  aggiorna(serie: readonly Serie[]): { tempi: number[]; valori: number[][] } {
    const r = this.registro;
    this.allinea();
    for (let i = this.tempi.length; i < r.length; i++) this.tempi.push(r.tempo(i));
    const valori = serie.map((s) => {
      const k = chiaveSerie(s);
      let v = this.valori.get(k);
      if (!v || v.length > this.tempi.length) v = [];
      for (let i = v.length; i < this.tempi.length; i++) v.push(valore(r, i, s));
      this.valori.set(k, v);
      return v;
    });
    return { tempi: this.tempi, valori };
  }
}

/** CSV with a header (time and one column per series), comma-separated, dot decimals. */
export function csv(
  intestazioni: readonly string[],
  tempi: readonly number[],
  valori: readonly number[][],
): string {
  const righe = [['t (s)', ...intestazioni].map((x) => `"${x.replace(/"/g, '""')}"`).join(',')];
  tempi.forEach((t, i) => righe.push([t, ...valori.map((v) => v[i])].map((x) => String(x ?? '')).join(',')));
  return righe.join('\n') + '\n';
}
