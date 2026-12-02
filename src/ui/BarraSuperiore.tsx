// Top bar (SPEC §10.1): board name, save state, the simulation controls (start, pause, time
// slider, speed), undo/redo, menu.
import { useEffect, useId, useRef, useState } from 'react';
import { t, type ChiaveTesto } from '../i18n';
import { nuovaLavagna } from '../stato/apri';
import { puoAnnullare, puoRipetere } from '../stato/cronologia';
import { useDocumento } from '../stato/documento';
import { useSalvataggio } from '../stato/salvataggio';
import { apriFile, esportaPng, salva } from './azioniFile';
import stili from './BarraSuperiore.module.css';
import { attivaPresentazione } from './comandi';
import comuni from './comuni.module.css';
import { ControlliSimulazione } from './ControlliSimulazione';
import { Icona } from './Icona';

export type Finestra = 'lavagne' | 'esempi' | 'link' | 'impostazioni' | 'scorciatoie' | 'scena';

interface VoceMenu {
  readonly chiave: ChiaveTesto;
  readonly azione: () => void;
  readonly separa?: boolean;
}

function TitoloLavagna() {
  const titolo = useDocumento((s) => s.documento.metadati.titolo);
  const solaLettura = useDocumento((s) => s.solaLettura);
  return (
    <input
      key={titolo}
      className={stili.titolo}
      aria-label={t('barra.titolo')}
      placeholder={t('barra.senzaTitolo')}
      defaultValue={titolo}
      maxLength={120}
      readOnly={solaLettura}
      onBlur={(e) => useDocumento.getState().rinomina(e.target.value.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          if (e.key === 'Escape') e.currentTarget.value = titolo;
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function StatoSalvataggio() {
  const stato = useSalvataggio((s) => s.stato);
  const solaLettura = useDocumento((s) => s.solaLettura);
  if (solaLettura) {
    return (
      <span className={`${comuni.etichetta} ${stili.stato}`} title={t('barra.solaLetturaSpiegazione')}>
        {t('barra.solaLettura')}
      </span>
    );
  }
  const testo = t(
    stato === 'salvato' ? 'barra.salvato' : stato === 'errore' ? 'barra.erroreSalvataggio' : 'barra.inAttesa',
  );
  return (
    <span
      className={stili.stato}
      data-stato={stato}
      role="status"
      title={testo}
      aria-label={testo}
      data-testid="stato-salvataggio"
    >
      <Icona nome={stato === 'errore' ? 'avviso' : 'salvato'} />
    </span>
  );
}

export function BarraSuperiore({ apri }: { readonly apri: (f: Finestra) => void }) {
  const cronologia = useDocumento((s) => s.cronologia);
  const solaLettura = useDocumento((s) => s.solaLettura);
  const [menuAperto, setMenuAperto] = useState(false);
  const idMenu = useId();
  const contenitore = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuAperto) return;
    const fuori = (e: PointerEvent) => {
      if (!contenitore.current?.contains(e.target as Node)) setMenuAperto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAperto(false);
    };
    document.addEventListener('pointerdown', fuori);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fuori);
      document.removeEventListener('keydown', esc);
    };
  }, [menuAperto]);

  const voci: VoceMenu[] = [
    { chiave: 'menu.lavagne', azione: () => apri('lavagne') },
    { chiave: 'menu.esempi', azione: () => apri('esempi') },
    { chiave: 'menu.nuova', azione: () => void nuovaLavagna() },
    { chiave: 'menu.apri', azione: () => void apriFile(), separa: true },
    { chiave: 'menu.salva', azione: () => void salva(false) },
    { chiave: 'menu.salvaConNome', azione: () => void salva(true) },
    { chiave: 'menu.link', azione: () => apri('link') },
    { chiave: 'menu.esportaPng', azione: () => void esportaPng() },
    { chiave: 'menu.scena', azione: () => apri('scena'), separa: true },
    { chiave: 'menu.presentazione', azione: () => attivaPresentazione(true) },
    { chiave: 'menu.scorciatoie', azione: () => apri('scorciatoie') },
    { chiave: 'barra.impostazioni', azione: () => apri('impostazioni') },
  ];

  return (
    <header className={stili.barra}>
      <span className={stili.marchio}>{t('app.nomeBreve')}</span>
      <TitoloLavagna />
      <StatoSalvataggio />
      <ControlliSimulazione />
      <div className={stili.destra}>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.icona}`}
          aria-label={t('barra.annulla')}
          title={`${t('barra.annulla')} (Ctrl+Z)`}
          disabled={solaLettura || !puoAnnullare(cronologia)}
          onClick={() => useDocumento.getState().annulla()}
        >
          <Icona nome="annulla" />
        </button>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.icona}`}
          aria-label={t('barra.ripeti')}
          title={`${t('barra.ripeti')} (Ctrl+Maiusc+Z)`}
          disabled={solaLettura || !puoRipetere(cronologia)}
          onClick={() => useDocumento.getState().ripeti()}
        >
          <Icona nome="ripeti" />
        </button>
        <div ref={contenitore} className={stili.ancora}>
          <button
            type="button"
            className={`${comuni.pulsante} ${comuni.icona}`}
            aria-label={t('barra.menu')}
            title={t('barra.menu')}
            aria-expanded={menuAperto}
            aria-controls={idMenu}
            onClick={() => setMenuAperto((a) => !a)}
          >
            <Icona nome="menu" />
          </button>
          {menuAperto && (
            <ul id={idMenu} className={`${comuni.pannello} ${stili.menu}`}>
              {voci.map((v) => (
                <li key={v.chiave} className={v.separa ? stili.separa : undefined}>
                  <button
                    type="button"
                    className={stili.voce}
                    onClick={() => {
                      setMenuAperto(false);
                      v.azione();
                    }}
                  >
                    {t(v.chiave)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
