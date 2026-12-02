// Toolbar (SPEC §9.2, §10.1): on the left on desktop, at the bottom on phones. Tools, the palette
// of objects, the snapping and view commands. Every button is at least 44 px (SPEC §9.4).
import { useEffect, useId, useRef, useState } from 'react';
import { COLORI_ANNOTAZIONE } from '../fisica/modello/annotazioni';
import { t, type ChiaveTesto } from '../i18n';
import { lavagnaAttiva } from '../lavagna/attiva';
import { useInterfaccia, type Strumento } from '../stato/interfaccia';
import type { VocePaletta } from '../stato/interfaccia';
import stili from './BarraStrumenti.module.css';
import comuni from './comuni.module.css';
import { Icona, type NomeIcona } from './Icona';
import { DisegnoPaletta } from './DisegnoPaletta';

const GRUPPI: readonly { titolo: ChiaveTesto; tipi: readonly VocePaletta[] }[] = [
  { titolo: 'paletta.corpi', tipi: ['punto', 'blocco', 'disco', 'asta'] },
  {
    titolo: 'paletta.superfici',
    tipi: ['suolo', 'piano_inclinato', 'parete', 'segmento', 'guida_circolare'],
  },
  { titolo: 'paletta.collegamenti', tipi: ['fune', 'carrucola', 'molla', 'asta_rigida', 'forza'] },
  { titolo: 'paletta.annotazioni', tipi: ['freccia'] },
];

const STRUMENTI_BARRA: readonly { strumento: Strumento; icona: NomeIcona; chiave: ChiaveTesto }[] = [
  { strumento: 'selezione', icona: 'selezione', chiave: 'strumento.selezione' },
  { strumento: 'mano', icona: 'mano', chiave: 'strumento.mano' },
  { strumento: 'penna', icona: 'penna', chiave: 'strumento.penna' },
  { strumento: 'testo', icona: 'testo', chiave: 'strumento.testo' },
];

function Pulsante(props: {
  readonly icona: NomeIcona;
  readonly etichetta: string;
  readonly premuto?: boolean;
  readonly onClick: () => void;
  readonly espanso?: boolean;
  readonly controlla?: string;
}) {
  return (
    <button
      type="button"
      className={`${comuni.pulsante} ${comuni.icona} ${stili.pulsante}`}
      aria-label={props.etichetta}
      title={props.etichetta}
      aria-pressed={props.premuto}
      aria-expanded={props.espanso}
      aria-controls={props.controlla}
      onClick={props.onClick}
    >
      <Icona nome={props.icona} />
    </button>
  );
}

export function BarraStrumenti() {
  const ui = useInterfaccia();
  const [palettaAperta, setPalettaAperta] = useState(false);
  const idPaletta = useId();
  const pannello = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!palettaAperta) return;
    const fuori = (e: PointerEvent) => {
      if (!pannello.current?.parentElement?.contains(e.target as Node)) setPalettaAperta(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPalettaAperta(false);
    };
    document.addEventListener('pointerdown', fuori);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fuori);
      document.removeEventListener('keydown', esc);
    };
  }, [palettaAperta]);

  const scegli = (tipo: VocePaletta) => {
    ui.scegliPaletta(tipo);
    setPalettaAperta(false);
  };

  return (
    <nav className={stili.barra} aria-label={t('strumenti.titolo')}>
      <div className={stili.gruppo}>
        {STRUMENTI_BARRA.map((s) => (
          <Pulsante
            key={s.strumento}
            icona={s.icona}
            etichetta={t(s.chiave)}
            premuto={ui.strumento === s.strumento}
            onClick={() => ui.scegliStrumento(s.strumento)}
          />
        ))}
        <div className={stili.ancora}>
          <Pulsante
            icona="oggetti"
            etichetta={t('strumento.oggetti')}
            premuto={ui.strumento === 'inserisci' || ui.strumento === 'collega'}
            espanso={palettaAperta}
            controlla={idPaletta}
            onClick={() => setPalettaAperta((a) => !a)}
          />
          {palettaAperta && (
            <div ref={pannello} id={idPaletta} className={`${comuni.pannello} ${stili.paletta}`}>
              {GRUPPI.map((g) => (
                <section key={g.titolo}>
                  <h2 className={comuni.etichetta}>{t(g.titolo)}</h2>
                  <div className={stili.griglia}>
                    {g.tipi.map((tipo) => (
                      <button
                        key={tipo}
                        type="button"
                        className={stili.voce}
                        aria-pressed={
                          (ui.strumento === 'inserisci' || ui.strumento === 'collega') && ui.paletta === tipo
                        }
                        onClick={() => scegli(tipo)}
                      >
                        <DisegnoPaletta tipo={tipo} />
                        <span>{t(`paletta.${tipo}` as ChiaveTesto)}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              <p className={stili.suggerimento}>{t('paletta.suggerimento')}</p>
            </div>
          )}
        </div>
      </div>

      {ui.strumento === 'penna' && (
        <div className={stili.gruppo} role="radiogroup" aria-label={t('strumento.colorePenna')}>
          {COLORI_ANNOTAZIONE.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={ui.colorePenna === c}
              aria-label={t(`colore.${c}`)}
              title={t(`colore.${c}`)}
              className={stili.colore}
              data-colore={c}
              onClick={() => ui.imposta({ colorePenna: c })}
            />
          ))}
        </div>
      )}

      <div className={stili.gruppo}>
        <Pulsante
          icona="aggancio"
          etichetta={t('strumento.aggancio')}
          premuto={ui.agganciaGriglia}
          onClick={() => ui.imposta({ agganciaGriglia: !ui.agganciaGriglia })}
        />
        <Pulsante
          icona="appoggio"
          etichetta={t('strumento.agganciaSuperfici')}
          premuto={ui.agganciaSuperfici}
          onClick={() => ui.imposta({ agganciaSuperfici: !ui.agganciaSuperfici })}
        />
        <Pulsante
          icona="griglia"
          etichetta={t('strumento.griglia')}
          premuto={ui.grigliaVisibile}
          onClick={() => ui.imposta({ grigliaVisibile: !ui.grigliaVisibile })}
        />
        <Pulsante
          icona="multipla"
          etichetta={t('strumento.multipla')}
          premuto={ui.selezioneMultipla}
          onClick={() => ui.imposta({ selezioneMultipla: !ui.selezioneMultipla })}
        />
      </div>

      <div className={stili.gruppo}>
        <Pulsante
          icona="forze"
          etichetta={t('strumento.forze')}
          premuto={ui.mostraForze}
          onClick={() => ui.imposta({ mostraForze: !ui.mostraForze })}
        />
        <Pulsante
          icona="risultante"
          etichetta={t('strumento.risultante')}
          premuto={ui.mostraRisultante}
          onClick={() => ui.imposta({ mostraRisultante: !ui.mostraRisultante })}
        />
        <Pulsante
          icona="accelerazione"
          etichetta={t('strumento.accelerazioni')}
          premuto={ui.mostraAccelerazioni}
          onClick={() => ui.imposta({ mostraAccelerazioni: !ui.mostraAccelerazioni })}
        />
        <Pulsante
          icona="lucchetto"
          etichetta={t('strumento.bloccaScala')}
          premuto={ui.bloccaScala}
          onClick={() => ui.imposta({ bloccaScala: !ui.bloccaScala })}
        />
        <Pulsante
          icona="scia"
          etichetta={t('strumento.scia')}
          premuto={ui.mostraScia}
          onClick={() => ui.imposta({ mostraScia: !ui.mostraScia })}
        />
        <Pulsante
          icona="stroboscopia"
          etichetta={t('strumento.stroboscopia')}
          premuto={ui.stroboscopia}
          onClick={() => ui.imposta({ stroboscopia: !ui.stroboscopia, mostraScia: true })}
        />
        <Pulsante
          icona="grafico"
          etichetta={t('pannello.apri')}
          premuto={ui.pannello !== null}
          onClick={() => ui.imposta({ pannello: ui.pannello ? null : 'energia' })}
        />
      </div>

      <div className={stili.gruppo}>
        <Pulsante
          icona="zoomPiu"
          etichetta={t('strumento.zoomPiu')}
          onClick={() => lavagnaAttiva()?.zoom(1.5)}
        />
        <Pulsante
          icona="zoomMeno"
          etichetta={t('strumento.zoomMeno')}
          onClick={() => lavagnaAttiva()?.zoom(1 / 1.5)}
        />
        <Pulsante
          icona="inquadra"
          etichetta={t('strumento.inquadra')}
          onClick={() => lavagnaAttiva()?.inquadraTutto()}
        />
        <Pulsante
          icona="origine"
          etichetta={t('strumento.origine')}
          onClick={() => lavagnaAttiva()?.tornaAllOrigine()}
        />
      </div>
    </nav>
  );
}
