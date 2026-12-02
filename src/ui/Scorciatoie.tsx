// Keyboard shortcuts (SPEC §9.4) and the «?» list. Shortcuts are only a faster way: every action
// is also reachable with a button (SPEC §3.2).
import { useEffect } from 'react';
import { t, type ChiaveTesto } from '../i18n';
import { lavagnaAttiva } from '../lavagna/attiva';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { useSimulazione } from '../stato/simulazione';
import {
  attivaPresentazione,
  copiaSelezione,
  duplicaSelezione,
  eliminaSelezione,
  incollaAppunti,
  selezionaTutto,
} from './comandi';
import { Dialogo } from './Dialogo';
import stili from './Scorciatoie.module.css';

const ELENCO: readonly (readonly [string, ChiaveTesto])[] = [
  ['V', 'scorciatoie.selezione'],
  ['H', 'scorciatoie.mano'],
  ['P', 'scorciatoie.penna'],
  ['T', 'scorciatoie.testo'],
  ['Spazio', 'scorciatoie.avvia'],
  ['Spazio + trascina', 'scorciatoie.pan'],
  ['R', 'scorciatoie.ricomincia'],
  ['Rotellina', 'scorciatoie.rotella'],
  ['Ctrl+Z', 'scorciatoie.annulla'],
  ['Ctrl+Maiusc+Z', 'scorciatoie.ripeti'],
  ['Canc', 'scorciatoie.elimina'],
  ['Ctrl+D', 'scorciatoie.duplica'],
  ['Ctrl+C, Ctrl+V', 'scorciatoie.copia'],
  ['Ctrl+A', 'scorciatoie.tutto'],
  ['F', 'scorciatoie.inquadra'],
  ['Esc', 'scorciatoie.esc'],
  ['Alt', 'scorciatoie.alt'],
  ['Maiusc', 'scorciatoie.shift'],
  ['?', 'scorciatoie.aiuto'],
];

export function ElencoScorciatoie({
  aperta,
  onChiudi,
}: {
  readonly aperta: boolean;
  readonly onChiudi: () => void;
}) {
  return (
    <Dialogo
      aperto={aperta}
      titolo={t('scorciatoie.titolo')}
      chiudi={t('scorciatoie.chiudi')}
      onChiudi={onChiudi}
    >
      <dl className={stili.elenco}>
        {ELENCO.map(([tasto, chiave]) => (
          <div key={chiave} className={stili.riga}>
            <dt>
              <kbd>{tasto}</kbd>
            </dt>
            <dd>{t(chiave)}</dd>
          </div>
        ))}
      </dl>
    </Dialogo>
  );
}

function inCampo(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return !!el?.closest('input, textarea, select, [contenteditable="true"]');
}

/** Installs the shortcuts while the board is on screen. `aiuto` opens the list. */
export function useScorciatoie(aiuto: () => void, finestraAperta: boolean): void {
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if (finestraAperta || inCampo(e) || e.defaultPrevented) return;
      const ui = useInterfaccia.getState();
      const doc = useDocumento.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      let gestito = true;
      if (mod && k === 'z') {
        if (e.shiftKey) doc.ripeti();
        else doc.annulla();
      } else if (mod && k === 'y') doc.ripeti();
      else if (mod && k === 'd') duplicaSelezione();
      else if (mod && k === 'c') copiaSelezione();
      else if (mod && k === 'v') incollaAppunti();
      else if (mod && k === 'a') selezionaTutto();
      else if (mod || e.altKey) gestito = false;
      else if (e.key === 'Delete' || e.key === 'Backspace') eliminaSelezione();
      else if (e.key === 'Escape') {
        if (!lavagnaAttiva()?.annullaGesto()) {
          if (ui.presentazione) attivaPresentazione(false);
          else ui.imposta({ selezione: [], strumento: 'selezione' });
        }
      } else if (k === 'v') ui.scegliStrumento('selezione');
      else if (k === 'h') ui.scegliStrumento('mano');
      else if (k === 'p') ui.scegliStrumento('penna');
      else if (k === 't') ui.scegliStrumento('testo');
      else if (k === 'f') lavagnaAttiva()?.inquadraTutto();
      else if (k === 'r') useSimulazione.getState().ricomincia();
      else if (e.key === '?') aiuto();
      else gestito = false;
      if (gestito) e.preventDefault();
    };
    window.addEventListener('keydown', tasto);
    return () => window.removeEventListener('keydown', tasto);
  }, [aiuto, finestraAperta]);
}
