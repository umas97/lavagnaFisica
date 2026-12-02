// Main screen (SPEC §10.1): top bar, toolbar, board, inspector, and the windows opened from the
// menu. In presentation mode the top bar and the inspector step aside, the toolbar stays (the pen
// and the hand are what a teacher uses at the board) and an exit button is always visible.
import { useCallback, useEffect, useState } from 'react';
import { ascoltaSuggerimenti } from '../lavagna/suggerimenti';
import { mostraAvviso } from './avvisi';
import { t } from '../i18n';
import { LavagnaCanvas } from '../lavagna/LavagnaCanvas';
import { useInterfaccia } from '../stato/interfaccia';
import stili from './App.module.css';
import { Avvisi } from './Avvisi';
import { BannerPwa } from './BannerPwa';
import { BarraStrumenti } from './BarraStrumenti';
import { BarraSuperiore, type Finestra } from './BarraSuperiore';
import { ParametriScena } from './ParametriScena';
import { ControlliSimulazione, DomandaSimulazione } from './ControlliSimulazione';
import { PannelloSimulazione } from './PannelloSimulazione';
import { attivaPresentazione } from './comandi';
import comuni from './comuni.module.css';
import { CondividiLink } from './CondividiLink';
import { Esempi } from './Esempi';
import { Icona } from './Icona';
import { Impostazioni } from './Impostazioni';
import { Ispettore } from './Ispettore';
import { LeMieLavagne } from './LeMieLavagne';
import { MenuContestuale } from './MenuContestuale';
import { ElencoScorciatoie, useScorciatoie } from './Scorciatoie';
import { applicaTema, leggiTema, type Tema } from './tema';

export function App() {
  const [tema, setTema] = useState<Tema>(leggiTema);
  const [finestra, setFinestra] = useState<Finestra | null>(null);
  const presentazione = useInterfaccia((s) => s.presentazione);

  const cambiaTema = (nuovo: Tema) => {
    setTema(nuovo);
    applicaTema(nuovo);
  };
  const chiudi = useCallback(() => setFinestra(null), []);
  const aiuto = useCallback(() => setFinestra('scorciatoie'), []);
  useScorciatoie(aiuto, finestra !== null);
  useEffect(() => {
    ascoltaSuggerimenti(() => mostraAvviso({ tipo: 'info', testo: t('paletta.suggerimentoForza') }));
    return () => ascoltaSuggerimenti(null);
  }, []);

  return (
    <div className={stili.app} data-presentazione={presentazione}>
      <h1 className={stili.soloLettori}>{t('app.nome')}</h1>
      {!presentazione && <BarraSuperiore apri={setFinestra} />}
      <main className={stili.principale}>
        <BarraStrumenti />
        <div className={stili.colonna}>
          <LavagnaCanvas />
          <PannelloSimulazione />
        </div>
        {!presentazione && <Ispettore />}
      </main>
      {presentazione && (
        <div className={`${comuni.pannello} ${stili.simulazione}`}>
          <ControlliSimulazione />
        </div>
      )}
      {presentazione && (
        <button
          type="button"
          className={`${comuni.pulsante} ${stili.esci}`}
          onClick={() => attivaPresentazione(false)}
        >
          <Icona nome="presentazione" />
          {t('presentazione.esci')}
        </button>
      )}
      <LeMieLavagne aperta={finestra === 'lavagne'} onChiudi={chiudi} />
      <Esempi aperta={finestra === 'esempi'} onChiudi={chiudi} />
      <CondividiLink aperta={finestra === 'link'} onChiudi={chiudi} />
      <ParametriScena aperta={finestra === 'scena'} onChiudi={chiudi} />
      <ElencoScorciatoie aperta={finestra === 'scorciatoie'} onChiudi={chiudi} />
      <Impostazioni aperta={finestra === 'impostazioni'} tema={tema} onTema={cambiaTema} onChiudi={chiudi} />
      <DomandaSimulazione />
      <MenuContestuale />
      <Avvisi />
      <BannerPwa />
    </div>
  );
}
