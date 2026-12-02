// Line icons drawn for the app (24×24, 1.75 stroke, currentColor), so no icon font or library.
// They are decorative: every button carrying one also has a text label (aria-label or text).
const PERCORSI = {
  selezione: 'M5 3l13 8-6 1.5L9 19z',
  mano: 'M8 13V5.5a1.5 1.5 0 013 0V12m0-6.5V4a1.5 1.5 0 013 0v8m0-6.5a1.5 1.5 0 013 0V13m0-4a1.5 1.5 0 013 0v5a7 7 0 01-7 7h-1.5a6 6 0 01-4.6-2.2L4.6 15a1.5 1.5 0 012.3-1.9L8 14.5',
  penna: 'M4 20l4-1 11-11-3-3L5 16zM14 7l3 3',
  testo: 'M5 6V4h14v2M12 4v16M9 20h6',
  oggetti: 'M4 4h7v7H4zM17.5 4a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM4 20l3.5-6 3.5 6zM14 14h7v7h-7z',
  aggancio: 'M4 4v16h16M4 9h16M4 14h16M9 4v16M14 4v16',
  multipla: 'M3 8h10v10H3zM8 3h13v13H17',
  griglia: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  zoomPiu: 'M11 4a7 7 0 110 14 7 7 0 010-14zM16 16l5 5M8 11h6M11 8v6',
  zoomMeno: 'M11 4a7 7 0 110 14 7 7 0 010-14zM16 16l5 5M8 11h6',
  inquadra: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9h6v6H9z',
  origine: 'M12 3v18M3 12h18M12 8a4 4 0 110 8 4 4 0 010-8z',
  annulla: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  ripeti: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chiudi: 'M6 6l12 12M18 6L6 18',
  su: 'M6 15l6-6 6 6',
  giu: 'M6 9l6 6 6-6',
  elimina: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  duplica: 'M8 8h12v12H8zM4 16V4h12',
  davanti: 'M4 14V4h10M8 8h12v12H8z',
  dietro: 'M10 10h10v10H10zM4 14V4h10v6',
  presentazione: 'M3 4h18v12H3zM8 20h8M12 16v4',
  salvato: 'M5 12l4 4 10-10',
  avviso: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  appoggio: 'M3 20h18M5 20l3-4M10 20l3-4M15 20l3-4M8 6h8v8H8z',
  forze: 'M9 9h6v6H9zM12 9V2M12 2l-3 3M12 2l3 3M12 15v7M12 22l-3-3M12 22l3-3',
  risultante: 'M5 19L19 5M19 5h-7M19 5v7M3 17L17 3',
  accelerazione: 'M3 12h14M17 12l-4-4M17 12l-4 4M21 7v10',
  lucchetto: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 017 0V11M12 15v2',
  scia: 'M3 20c4-1 6-5 8-9s5-6 10-7M18 2l3 2-2 3',
  stroboscopia:
    'M4 19.5a1.5 1.5 0 110 .01M9 14a1.5 1.5 0 110 .01M14 9.5a1.5 1.5 0 110 .01M20 5.5a1.5 1.5 0 110 .01',
  grafico: 'M4 4v16h16M7 16l4-5 3 3 5-7',
  avvia: 'M7 4.5v15l12.5-7.5z',
  pausa: 'M8 5v14M16 5v14',
  ricomincia: 'M4 5v5h5M4.6 10A8 8 0 1112 20a8 8 0 01-7.2-4.5',
} as const;

export type NomeIcona = keyof typeof PERCORSI;

export function Icona({ nome }: { readonly nome: NomeIcona }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PERCORSI[nome]} />
    </svg>
  );
}
