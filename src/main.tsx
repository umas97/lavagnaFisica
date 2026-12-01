import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registraFileHandler } from './pwa/fileHandler';
import { registraServiceWorker } from './pwa/registra';
import { chiediPersistenza } from './stato/archivio';
import { apriLink, apriUltima } from './stato/apri';
import { avviaSalvataggioAutomatico } from './stato/salvataggio';
import { App } from './ui/App';
import { mostraAvviso, mostraErroreDocumento } from './ui/avvisi';
import { ErroreFatale } from './ui/ErroreFatale';
import { applicaTema, leggiTema } from './ui/tema';
import { t } from './i18n';
import './ui/stili/font.css';
import './ui/stili/token.css';
import './ui/stili/base.css';

/**
 * Which board to show first (SPEC §2.3): a link in the address opens as a new board, otherwise the
 * board open last time comes back as it was.
 */
async function avvia(): Promise<void> {
  void chiediPersistenza();
  try {
    const hash = location.hash;
    // the scene is about to be saved on the device: the address no longer needs to carry it, and
    // a reload must not open it a second time
    if (hash.startsWith('#s=')) history.replaceState(null, '', location.pathname + location.search);
    const daLink = await apriLink(hash);
    if (daLink) {
      if (!daLink.ok) {
        mostraErroreDocumento(daLink.errore);
        await apriUltima();
      } else if (daLink.solaLettura) {
        mostraAvviso({ tipo: 'info', testo: t('apertura.solaLettura') });
      }
      return;
    }
  } catch (errore) {
    console.error('Link non aperto', errore);
  }
  await apriUltima();
}

// public/compat.js has already shown the notice if this browser is not supported (SPEC §3.2)
if (!window.__lavagnaNonSupportata) {
  applicaTema(leggiTema());
  const radice = document.getElementById('app');
  // a blocked IndexedDB must not leave a blank page: after a while the app starts anyway
  const pazienza = new Promise<void>((ok) => setTimeout(ok, 3000));
  void Promise.race([avvia().catch((e: unknown) => console.error(e)), pazienza]).finally(() => {
    avviaSalvataggioAutomatico();
    registraFileHandler();
    window.addEventListener('hashchange', () => {
      if (location.hash.startsWith('#s=')) void avvia();
    });
    if (radice) {
      createRoot(radice).render(
        <StrictMode>
          <ErroreFatale>
            <App />
          </ErroreFatale>
        </StrictMode>,
      );
    }
  });
  if (import.meta.env.PROD) registraServiceWorker();
}
