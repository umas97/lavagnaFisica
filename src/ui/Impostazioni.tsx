// Settings (SPEC §10.1). Phase 0: theme and "Informazioni" (version and build date, SPEC §13.1).
// The other settings (UI scale, significant digits, g, weight notation, force colours) come with
// the phases that use them.
import { useEffect, useId, useRef } from 'react';
import { t } from '../i18n';
import stili from './Impostazioni.module.css';
import comuni from './comuni.module.css';
import { TEMI, type Tema } from './tema';

interface Props {
  readonly aperta: boolean;
  readonly tema: Tema;
  readonly onTema: (tema: Tema) => void;
  readonly onChiudi: () => void;
}

export function Impostazioni({ aperta, tema, onTema, onChiudi }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titoloId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (aperta && !dialog.open) dialog.showModal();
    if (!aperta && dialog.open) dialog.close();
  }, [aperta]);

  return (
    <dialog ref={dialogRef} className={stili.dialogo} aria-labelledby={titoloId} onClose={onChiudi}>
      <header className={comuni.pannelloTesta}>
        <h2 id={titoloId}>{t('impostazioni.titolo')}</h2>
        <button type="button" className={comuni.pulsante} onClick={onChiudi}>
          {t('impostazioni.chiudi')}
        </button>
      </header>

      <div className={comuni.pannelloCorpo}>
        <fieldset className={stili.gruppo}>
          <legend className={comuni.etichetta}>{t('impostazioni.tema')}</legend>
          {TEMI.map((valore) => (
            <label key={valore} className={stili.scelta}>
              <input
                type="radio"
                name="tema"
                value={valore}
                checked={tema === valore}
                onChange={() => onTema(valore)}
              />
              {t(`impostazioni.tema.${valore}`)}
            </label>
          ))}
        </fieldset>

        <section className={stili.gruppo}>
          <h3 className={comuni.etichetta}>{t('impostazioni.informazioni')}</h3>
          <p data-testid="versione" className={comuni.valore}>
            {t('impostazioni.versione', { version: __APP_VERSION__, date: __BUILD_DATE__ })}
          </p>
          <p>{t('impostazioni.privacy')}</p>
          <p>{t('impostazioni.licenza')}</p>
        </section>
      </div>
    </dialog>
  );
}
