// The panel under the board (SPEC §8.4, §10.1): energy bars and graphs in time, one at a time,
// opened from the toolbar. The board gets shorter without moving or rescaling anything.
import { t } from '../i18n';
import { useInterfaccia } from '../stato/interfaccia';
import { BarreEnergia } from './BarreEnergia';
import comuni from './comuni.module.css';
import { Grafico } from './Grafico';
import { Icona } from './Icona';
import stili from './PannelloSimulazione.module.css';

export function PannelloSimulazione() {
  const pannello = useInterfaccia((s) => s.pannello);
  if (!pannello) return null;
  const scegli = (p: 'energia' | 'grafico') => useInterfaccia.getState().imposta({ pannello: p });
  return (
    <section className={stili.pannello} aria-label={t('pannello.titolo')}>
      <header className={stili.testa}>
        <div role="tablist" className={stili.schede}>
          {(['energia', 'grafico'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={pannello === p}
              className={stili.scheda}
              onClick={() => scegli(p)}
            >
              {t(p === 'energia' ? 'pannello.energia' : 'pannello.grafico')}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.icona}`}
          aria-label={t('pannello.chiudi')}
          title={t('pannello.chiudi')}
          onClick={() => useInterfaccia.getState().imposta({ pannello: null })}
        >
          <Icona nome="chiudi" />
        </button>
      </header>
      <div role="tabpanel" className={stili.corpo}>
        {pannello === 'energia' ? (
          <>
            <BarreEnergia />
            <p className={stili.nota}>{t('energia.spiegazione')}</p>
          </>
        ) : (
          <Grafico />
        )}
      </div>
    </section>
  );
}
