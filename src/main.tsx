import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registraServiceWorker } from './pwa/registra';
import { App } from './ui/App';
import { ErroreFatale } from './ui/ErroreFatale';
import { applicaTema, leggiTema } from './ui/tema';
import './ui/stili/font.css';
import './ui/stili/token.css';
import './ui/stili/base.css';

// public/compat.js has already shown the notice if this browser is not supported (SPEC §3.2)
if (!window.__lavagnaNonSupportata) {
  applicaTema(leggiTema());
  const radice = document.getElementById('app');
  if (radice) {
    createRoot(radice).render(
      <StrictMode>
        <ErroreFatale>
          <App />
        </ErroreFatale>
      </StrictMode>,
    );
  }
  if (import.meta.env.PROD) registraServiceWorker();
}
