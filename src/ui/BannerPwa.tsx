// Update banner and "ready offline" notice (SPEC §13.1).
import { useSyncExternalStore } from 'react';
import { t } from '../i18n';
import {
  aggiorna,
  ascoltaStatoPwa,
  leggiStatoPwa,
  nascondiAggiornamento,
  nascondiProntaOffline,
} from '../pwa/registra';
import stili from './BannerPwa.module.css';
import comuni from './comuni.module.css';

export function BannerPwa() {
  const stato = useSyncExternalStore(ascoltaStatoPwa, leggiStatoPwa);

  if (stato.aggiornamentoPronto) {
    return (
      <div className={stili.banner} role="status">
        <span>{t('pwa.aggiornamento')}</span>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.primario}`}
          onClick={() => void aggiorna()}
        >
          {t('pwa.aggiorna')}
        </button>
        <button type="button" className={comuni.pulsante} onClick={nascondiAggiornamento}>
          {t('pwa.dopo')}
        </button>
      </div>
    );
  }
  if (stato.prontaOffline) {
    return (
      <div className={stili.banner} role="status">
        <span>{t('pwa.prontaOffline')}</span>
        <button type="button" className={comuni.pulsante} onClick={nascondiProntaOffline}>
          {t('pwa.ok')}
        </button>
      </div>
    );
  }
  return null;
}
