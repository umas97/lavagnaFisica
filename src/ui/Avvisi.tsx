// Shows the current message: information fades by itself, errors wait for «Ok».
import { useEffect } from 'react';
import { t } from '../i18n';
import { chiudiAvviso, useAvvisi } from './avvisi';
import stili from './BannerPwa.module.css';
import comuni from './comuni.module.css';

const DURATA_INFO_MS = 4000;

export function Avvisi() {
  const avviso = useAvvisi((s) => s.avviso);

  useEffect(() => {
    if (avviso?.tipo !== 'info') return;
    const timer = setTimeout(chiudiAvviso, DURATA_INFO_MS);
    return () => clearTimeout(timer);
  }, [avviso]);

  if (!avviso) return null;
  return (
    <div
      className={`${stili.banner} ${stili.avviso}`}
      role={avviso.tipo === 'errore' ? 'alert' : 'status'}
      data-tipo={avviso.tipo}
    >
      <span>
        {avviso.titolo && <strong className={stili.titolo}>{avviso.titolo}</strong>}
        {avviso.testo}
      </span>
      <button type="button" className={comuni.pulsante} onClick={chiudiAvviso}>
        {t('apertura.ok')}
      </button>
    </div>
  );
}
