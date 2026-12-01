// Main screen (SPEC §10.1). Phase 0 is the scaffold: top bar, board host, settings, PWA banner.
import { useState } from 'react';
import { t } from '../i18n';
import { LavagnaCanvas } from '../lavagna/LavagnaCanvas';
import stili from './App.module.css';
import { BannerPwa } from './BannerPwa';
import { Impostazioni } from './Impostazioni';
import comuni from './comuni.module.css';
import { applicaTema, leggiTema, type Tema } from './tema';

export function App() {
  const [tema, setTema] = useState<Tema>(leggiTema);
  const [impostazioniAperte, setImpostazioniAperte] = useState(false);

  const cambiaTema = (nuovo: Tema) => {
    setTema(nuovo);
    applicaTema(nuovo);
  };

  return (
    <div className={stili.app}>
      <header className={stili.barra}>
        <h1 className={stili.titolo}>{t('app.nome')}</h1>
        <button type="button" className={comuni.pulsante} onClick={() => setImpostazioniAperte(true)}>
          {t('barra.impostazioni')}
        </button>
      </header>
      <main className={stili.principale}>
        <LavagnaCanvas />
      </main>
      <Impostazioni
        aperta={impostazioniAperte}
        tema={tema}
        onTema={cambiaTema}
        onChiudi={() => setImpostazioniAperte(false)}
      />
      <BannerPwa />
    </div>
  );
}
