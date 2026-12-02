// Interface state that is not part of the document (SPEC §5.2): the current tool, the selection,
// the board options. It is never undone or saved in the file.
import { create } from 'zustand';
import type { ColoreAnnotazione } from '../fisica/modello/annotazioni';
import type { Serie } from '../fisica/simulazione/serie';
import { TIPI_LEGAME, type TipoLegame } from './nuoviCollegamenti';
import type { TipoPaletta } from './nuoviOggetti';

/** What the palette places: an object, a pulley, an applied force, or a link drawn by dragging. */
export type VocePaletta = TipoPaletta | TipoLegame | 'carrucola' | 'forza';
export const eLegame = (v: VocePaletta): v is TipoLegame => (TIPI_LEGAME as readonly string[]).includes(v);

export const STRUMENTI = ['selezione', 'mano', 'penna', 'testo', 'inserisci', 'collega'] as const;
export type Strumento = (typeof STRUMENTI)[number];

export interface StatoInterfaccia {
  readonly strumento: Strumento;
  /** Kind of object placed by the 'inserisci' tool. */
  readonly paletta: VocePaletta;
  /** Selected object ids, in selection order. */
  readonly selezione: readonly string[];
  /** Touch: every tap adds to the selection («seleziona più», SPEC §9.3). */
  readonly selezioneMultipla: boolean;
  readonly agganciaGriglia: boolean;
  /** Bodies let go near a surface rest on it (SPEC §9.3); Alt suspends it. */
  readonly agganciaSuperfici: boolean;
  readonly grigliaVisibile: boolean;
  readonly presentazione: boolean;
  /** Text being edited in place, or null. */
  readonly testoInModifica: string | null;
  readonly colorePenna: ColoreAnnotazione;
  /** Which computed quantities the board shows (SPEC §8.2, §8.4). */
  readonly mostraForze: boolean;
  readonly mostraRisultante: boolean;
  readonly mostraAccelerazioni: boolean;
  /** Arrow scales kept as they are, so arrows stay proportional to their quantity (SPEC §8.2). */
  readonly bloccaScala: boolean;
  /** Trail of the trajectory during a simulation (on at start, decision 54), with dots. */
  readonly mostraScia: boolean;
  readonly stroboscopia: boolean;
  /** Panel under the board: energy bars, graph, or closed (SPEC §8.4). */
  readonly pannello: 'energia' | 'grafico' | null;
  /** Series drawn in the graph; empty: the first moving body's speed. */
  readonly serieGrafico: readonly Serie[];
  /** Open context menu, at this page point (CSS px), or null. */
  readonly menu: { readonly x: number; readonly y: number } | null;

  scegliStrumento(strumento: Strumento): void;
  scegliPaletta(tipo: VocePaletta): void;
  seleziona(ids: readonly string[]): void;
  imposta(
    parziale: Partial<Omit<StatoInterfaccia, 'scegliStrumento' | 'scegliPaletta' | 'seleziona' | 'imposta'>>,
  ): void;
}

export const useInterfaccia = create<StatoInterfaccia>()((set) => ({
  strumento: 'selezione',
  paletta: 'blocco',
  selezione: [],
  selezioneMultipla: false,
  /** On at start: values come out round in the inspector (decision 36); Alt suspends it. */
  agganciaGriglia: true,
  agganciaSuperfici: true,
  grigliaVisibile: true,
  presentazione: false,
  testoInModifica: null,
  colorePenna: 'testo',
  mostraForze: true,
  mostraRisultante: false,
  mostraAccelerazioni: true,
  bloccaScala: true,
  mostraScia: true,
  stroboscopia: false,
  pannello: null,
  serieGrafico: [],
  menu: null,

  scegliStrumento: (strumento) => set({ strumento, testoInModifica: null }),
  scegliPaletta: (paletta) =>
    set({ paletta, strumento: eLegame(paletta) ? 'collega' : 'inserisci', testoInModifica: null }),
  seleziona: (ids) => set({ selezione: ids }),
  imposta: (parziale) => set(parziale),
}));
