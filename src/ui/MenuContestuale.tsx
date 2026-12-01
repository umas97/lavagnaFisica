// Context menu of the board (SPEC §9.3): right click or long press. The same actions are in the
// inspector and in the keyboard shortcuts, so nothing is reachable only from here.
import { useEffect, useRef } from 'react';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import stili from './BarraSuperiore.module.css';
import {
  copiaSelezione,
  duplicaSelezione,
  eliminaSelezione,
  haAppunti,
  incollaAppunti,
  riordinaSelezione,
  selezionaTutto,
} from './comandi';
import comuni from './comuni.module.css';

interface Voce {
  readonly chiave: ChiaveTesto;
  readonly azione: () => void;
  readonly attiva: boolean;
}

export function MenuContestuale() {
  const menu = useInterfaccia((s) => s.menu);
  const selezione = useInterfaccia((s) => s.selezione);
  const solaLettura = useDocumento((s) => s.solaLettura);
  const lista = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!menu) return;
    const chiudi = () => useInterfaccia.getState().imposta({ menu: null });
    const fuori = (e: PointerEvent) => {
      if (!lista.current?.contains(e.target as Node)) chiudi();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        chiudi();
      }
    };
    lista.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    document.addEventListener('pointerdown', fuori, true);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', fuori, true);
      document.removeEventListener('keydown', esc, true);
    };
  }, [menu]);

  if (!menu) return null;
  const c = selezione.length > 0;
  const modificabile = !solaLettura;
  const voci: Voce[] = [
    { chiave: 'menu.copia', azione: copiaSelezione, attiva: c },
    { chiave: 'menu.incolla', azione: incollaAppunti, attiva: modificabile && haAppunti() },
    { chiave: 'ispettore.duplica', azione: duplicaSelezione, attiva: c && modificabile },
    { chiave: 'ispettore.elimina', azione: eliminaSelezione, attiva: c && modificabile },
    { chiave: 'ispettore.davanti', azione: () => riordinaSelezione('davanti'), attiva: c && modificabile },
    { chiave: 'ispettore.dietro', azione: () => riordinaSelezione('dietro'), attiva: c && modificabile },
    { chiave: 'menu.selezionaTutto', azione: selezionaTutto, attiva: true },
  ];
  // keep the menu inside the window
  const x = Math.min(menu.x, window.innerWidth - 240);
  const y = Math.min(menu.y, window.innerHeight - voci.length * 46 - 16);

  return (
    <ul
      ref={lista}
      className={`${comuni.pannello} ${stili.menu} ${stili.contestuale}`}
      style={{ left: Math.max(8, x), top: Math.max(8, y) }}
      aria-label={t('menu.contestuale')}
    >
      {voci.map((v) => (
        <li key={v.chiave}>
          <button
            type="button"
            className={stili.voce}
            disabled={!v.attiva}
            onClick={() => {
              useInterfaccia.getState().imposta({ menu: null });
              v.azione();
            }}
          >
            {t(v.chiave)}
          </button>
        </li>
      ))}
    </ul>
  );
}
