// Small pictures of the objects in the palette, drawn like on the board (body = warm fill,
// surface = cool fill with hatching).
import type { VocePaletta } from '../stato/interfaccia';
import stili from './BarraStrumenti.module.css';

const DISEGNI: Readonly<Record<VocePaletta, React.ReactNode>> = {
  punto: <circle cx="20" cy="14" r="4" className={stili.pieno} />,
  blocco: <rect x="9" y="7" width="22" height="14" rx="1" className={stili.corpo} />,
  disco: (
    <>
      <circle cx="20" cy="14" r="9" className={stili.corpo} />
      <path d="M20 14h9" className={stili.linea} />
    </>
  ),
  asta: <path d="M6 20L34 8" className={stili.asta} />,
  suolo: (
    <>
      <rect x="2" y="16" width="36" height="12" className={stili.superficie} />
      <path
        d="M2 16h36M6 16l-4 5M12 16l-4 5M18 16l-4 5M24 16l-4 5M30 16l-4 5M36 16l-4 5"
        className={stili.linea}
      />
    </>
  ),
  piano_inclinato: <path d="M4 24h32V6z" className={stili.superficie} />,
  parete: <path d="M22 4v22M22 6l4 4M22 12l4 4M22 18l4 4" className={stili.linea} />,
  segmento: <path d="M6 18L34 10M10 17l2 4M18 15l2 4M26 13l2 4" className={stili.linea} />,
  guida_circolare: <circle cx="20" cy="14" r="10" className={stili.guida} />,
  fune: <path d="M6 22L18 6M18 6c4-3 9-1 9 4v12" className={stili.linea} />,
  carrucola: (
    <>
      <circle cx="20" cy="16" r="8" className={stili.superficie} />
      <path d="M20 16V3M14 3h12" className={stili.linea} />
    </>
  ),
  molla: <path d="M4 14h6l2-6 4 12 4-12 4 12 4-12 2 6h6" className={stili.molla} />,
  asta_rigida: (
    <>
      <path d="M6 22L34 6" className={stili.astaRigida} />
      <circle cx="6" cy="22" r="2.5" className={stili.pieno} />
      <circle cx="34" cy="6" r="2.5" className={stili.pieno} />
    </>
  ),
  forza: (
    <>
      <rect x="4" y="9" width="12" height="10" rx="1" className={stili.corpo} />
      <path d="M10 14h24M34 14l-6-4M34 14l-6 4" className={stili.forza} />
    </>
  ),
  freccia: <path d="M6 20L32 8M32 8l-8 0M32 8l-3 7" className={stili.linea} />,
};

export function DisegnoPaletta({ tipo }: { readonly tipo: VocePaletta }) {
  return (
    <svg viewBox="0 0 40 28" aria-hidden="true" focusable="false" className={stili.disegno}>
      {DISEGNI[tipo]}
    </svg>
  );
}
