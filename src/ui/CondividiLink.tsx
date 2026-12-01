// «Condividi con un link» (SPEC §12.4): the whole board in the fragment of the address, which
// never reaches a server. Beyond 8000 characters the link may break in some apps: say so.
import { useEffect, useState } from 'react';
import { LINK_LUNGO } from '../documento/link';
import { t } from '../i18n';
import { linkCorrente } from './azioniFile';
import comuni from './comuni.module.css';
import stili from './CondividiLink.module.css';
import { Dialogo } from './Dialogo';

/** Mounted only while the window is open, so its state starts fresh every time. */
function Contenuto() {
  const [link, setLink] = useState('');
  const [copiato, setCopiato] = useState(false);

  useEffect(() => {
    let attuale = true;
    void linkCorrente().then((l) => attuale && setLink(l));
    return () => {
      attuale = false;
    };
  }, []);

  const copia = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiato(true);
    } catch {
      // clipboard refused (no permission): the text stays selectable in the field
    }
  };

  return (
    <>
      <p className={stili.spiegazione}>{t('link.spiegazione')}</p>
      <textarea
        className={stili.link}
        readOnly
        rows={4}
        value={link}
        aria-label={t('link.titolo')}
        data-testid="link"
        onFocus={(e) => e.currentTarget.select()}
      />
      <p className={`${comuni.etichetta} ${stili.lunghezza}`}>{t('link.lunghezza', { n: link.length })}</p>
      {link.length > LINK_LUNGO && (
        <p className={stili.avviso} role="alert">
          {t('link.lungo')}
        </p>
      )}
      <button
        type="button"
        className={`${comuni.pulsante} ${comuni.primario}`}
        disabled={!link}
        onClick={() => void copia()}
      >
        {copiato ? t('link.copiato') : t('link.copia')}
      </button>
    </>
  );
}

export function CondividiLink({
  aperta,
  onChiudi,
}: {
  readonly aperta: boolean;
  readonly onChiudi: () => void;
}) {
  return (
    <Dialogo aperto={aperta} titolo={t('link.titolo')} chiudi={t('link.chiudi')} onChiudi={onChiudi}>
      <Contenuto />
    </Dialogo>
  );
}
