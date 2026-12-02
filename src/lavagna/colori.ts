// Colours of the board, read from the CSS tokens (src/ui/stili/token.css) so the canvas follows
// the theme exactly like the panels. Read again whenever the theme changes.
import type { ColoreAnnotazione } from '../fisica/modello/annotazioni';
import { TIPI_FORZA, type TipoForza } from '../fisica/soluzione';

export interface Colori {
  readonly fondo: string;
  readonly griglia: string;
  readonly grigliaForte: string;
  readonly corpo: string;
  readonly corpoBordo: string;
  readonly superficie: string;
  readonly superficieBordo: string;
  readonly selezione: string;
  readonly inchiostro: string;
  readonly inchiostroTenue: string;
  readonly annotazione: Readonly<Record<ColoreAnnotazione, string>>;
  readonly fontTesto: string;
  readonly fontMono: string;
  /** Force colours (SPEC §8.2). */
  readonly forza: Readonly<Record<TipoForza, string>>;
  readonly risultante: string;
  readonly accelerazione: string;
  readonly avviso: string;
}

const TOKEN_FORZA: Record<TipoForza, string> = {
  peso: '--forza-peso',
  normale: '--forza-normale',
  tensione: '--forza-tensione',
  attrito_statico: '--forza-attrito',
  attrito_dinamico: '--forza-attrito',
  elastica: '--forza-elastica',
  applicata: '--forza-applicata',
  reazione: '--forza-reazione',
  // provisional: dissipative like friction (to confirm with the teacher)
  resistenza: '--forza-attrito',
};

export function leggiColori(el: Element): Colori {
  const stile = getComputedStyle(el);
  const v = (nome: string, riserva: string) => stile.getPropertyValue(nome).trim() || riserva;
  const inchiostro = v('--color-ink', '#121821');
  return {
    fondo: v('--lavagna-fondo', '#fbfcfd'),
    griglia: v('--lavagna-griglia', '#e6eaf0'),
    grigliaForte: v('--lavagna-griglia-forte', '#cdd5df'),
    corpo: v('--lavagna-corpo', '#f5e1d2'),
    corpoBordo: v('--lavagna-corpo-bordo', '#7a3a12'),
    superficie: v('--lavagna-superficie', '#d3dae3'),
    superficieBordo: v('--lavagna-superficie-bordo', '#4a5666'),
    selezione: v('--lavagna-selezione', '#1c58c8'),
    inchiostro,
    inchiostroTenue: v('--color-ink-muted', '#4a5666'),
    annotazione: {
      testo: inchiostro,
      accento: v('--color-accent', '#ad3907'),
      blu: v('--color-serie-2', '#1f5fd6'),
      verde: v('--color-serie-3', '#0f8a5f'),
      rosso: v('--color-errore', '#b3261e'),
    },
    fontTesto: v('--font-body', 'sans-serif'),
    fontMono: v('--font-mono', 'monospace'),
    forza: Object.fromEntries(TIPI_FORZA.map((t) => [t, v(TOKEN_FORZA[t], inchiostro)])) as Record<
      TipoForza,
      string
    >,
    risultante: v('--forza-risultante', inchiostro),
    accelerazione: v('--grandezza-accelerazione', '#0f8a5f'),
    avviso: v('--color-errore', '#b3261e'),
  };
}
