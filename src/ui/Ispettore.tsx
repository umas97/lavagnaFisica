// Inspector of the selection (SPEC §8.4, §10.1): on the right on desktop, a sheet rising from the
// bottom on phones. Phase 1 shows the parameters and the actions on the selection; the computed
// quantities arrive with the solver (Phase 2).
import { useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { duplicaSelezione, eliminaSelezione, riordinaSelezione } from './comandi';
import comuni from './comuni.module.css';
import { Icona } from './Icona';
import stili from './Ispettore.module.css';
import { CampiCoppia } from './CampiCoppia';
import { DiagrammaCorpo } from './DiagrammaCorpo';
import { altezzaPredefinita, leggiAltezza, limitaAltezza, PASSO, salvaAltezza } from './altezzaIspettore';
import { GrandezzeCollegamento } from './GrandezzeCollegamento';
import { GrandezzeCorpo } from './GrandezzeCorpo';
import { ParametriOggetto } from './ParametriOggetto';

/**
 * The top edge of the phone strip (decision 39): drag it, or use the arrow keys, to resize the
 * inspector. Hidden on desktop by the CSS, where the inspector is a column.
 */
function useAltezza(apri?: () => void) {
  const [altezza, setAltezza] = useState<number | null>(leggiAltezza);
  const imposta = (h: number) => {
    const limitata = limitaAltezza(h, window.innerHeight);
    setAltezza(limitata);
    salvaAltezza(limitata);
  };
  const attuale = () => altezza ?? altezzaPredefinita(window.innerHeight);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const aside = e.currentTarget.parentElement;
    if (!aside) return;
    // dragging the edge of the closed strip opens it
    apri?.();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const fondo = aside.getBoundingClientRect().bottom;
    const muovi = (ev: globalThis.PointerEvent) => imposta(fondo - ev.clientY);
    const fine = () => {
      window.removeEventListener('pointermove', muovi);
      window.removeEventListener('pointerup', fine);
      window.removeEventListener('pointercancel', fine);
    };
    window.addEventListener('pointermove', muovi);
    window.addEventListener('pointerup', fine);
    window.addEventListener('pointercancel', fine);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') imposta(attuale() + PASSO);
    else if (e.key === 'ArrowDown') imposta(attuale() - PASSO);
    else return;
    e.preventDefault();
  };
  const stile = (altezza === null ? {} : { '--altezza-ispettore': `${altezza}px` }) as CSSProperties;
  return { altezza, onPointerDown, onKeyDown, stile };
}

export function Ispettore() {
  const selezione = useInterfaccia((s) => s.selezione);
  const oggetti = useDocumento((s) => s.documento.scena.oggetti);
  const solaLettura = useDocumento((s) => s.solaLettura);
  const titoloId = useId();
  const corpoId = useId();
  // on phones the strip starts closed at every new selection (only its title shows): the board
  // stays free, and the details open when the user asks for them. Ignored on desktop by the CSS.
  const chiave = selezione.join(' ');
  const [aperto, setAperto] = useState<{ chiave: string; aperto: boolean }>({ chiave, aperto: false });
  const eAperto = aperto.chiave === chiave && aperto.aperto;
  const apri = (v: boolean) => setAperto({ chiave, aperto: v });
  const maniglia = useAltezza(() => apri(true));
  if (selezione.length === 0) return null;

  const scelti = oggetti.filter((o) => selezione.includes(o.id));
  const [unico] = scelti;
  const titolo =
    scelti.length === 1 && unico
      ? 'nome' in unico
        ? `${t(`oggetto.${unico.tipo}` as ChiaveTesto)} · ${unico.nome}`
        : t(`oggetto.${unico.tipo}` as ChiaveTesto)
      : t('ispettore.multipla', { n: scelti.length });

  return (
    <aside
      className={stili.ispettore}
      aria-labelledby={titoloId}
      style={maniglia.stile}
      data-aperto={eAperto}
    >
      <div
        className={stili.maniglia}
        role="separator"
        aria-orientation="horizontal"
        aria-label={t('ispettore.ridimensiona')}
        aria-valuenow={maniglia.altezza ?? undefined}
        tabIndex={0}
        onPointerDown={maniglia.onPointerDown}
        onKeyDown={maniglia.onKeyDown}
      />
      <header className={comuni.pannelloTesta}>
        <h2 id={titoloId}>{titolo}</h2>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.icona} ${stili.espandi}`}
          aria-expanded={eAperto}
          aria-controls={corpoId}
          aria-label={t(eAperto ? 'ispettore.nascondi' : 'ispettore.mostra')}
          title={t(eAperto ? 'ispettore.nascondi' : 'ispettore.mostra')}
          onClick={() => apri(!eAperto)}
        >
          <Icona nome={eAperto ? 'giu' : 'su'} />
        </button>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.icona} ${stili.chiudi}`}
          aria-label={t('ispettore.chiudi')}
          title={t('ispettore.chiudi')}
          onClick={() => useInterfaccia.getState().seleziona([])}
        >
          <Icona nome="chiudi" />
        </button>
      </header>
      <div className={stili.corpo} id={corpoId}>
        {scelti.length === 1 && unico && (
          <fieldset className={stili.parametri} disabled={solaLettura}>
            <ParametriOggetto key={unico.id} o={unico} />
          </fieldset>
        )}
        {scelti.length === 2 && <CampiCoppia a={scelti[0]!} b={scelti[1]!} />}
        {scelti.length === 1 && unico && <GrandezzeCorpo id={unico.id} />}
        {scelti.length === 1 && unico && <DiagrammaCorpo id={unico.id} />}
        {scelti.length === 1 &&
          unico &&
          (unico.tipo === 'fune' || unico.tipo === 'asta_rigida' || unico.tipo === 'molla') && (
            <GrandezzeCollegamento id={unico.id} tipo={unico.tipo} />
          )}
        {!solaLettura && (
          <div className={stili.azioni}>
            <button type="button" className={comuni.pulsante} onClick={duplicaSelezione}>
              <Icona nome="duplica" />
              {t('ispettore.duplica')}
            </button>
            <button type="button" className={comuni.pulsante} onClick={eliminaSelezione}>
              <Icona nome="elimina" />
              {t('ispettore.elimina')}
            </button>
            <button type="button" className={comuni.pulsante} onClick={() => riordinaSelezione('davanti')}>
              <Icona nome="davanti" />
              {t('ispettore.davanti')}
            </button>
            <button type="button" className={comuni.pulsante} onClick={() => riordinaSelezione('dietro')}>
              <Icona nome="dietro" />
              {t('ispettore.dietro')}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
