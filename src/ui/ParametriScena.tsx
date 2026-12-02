// Parameters of the scene (SPEC §6.5, §6.7, §7.5, §6.4): uniform gravity with its presets, the
// zero level of the gravitational potential energy, the coefficient of restitution of the impacts
// and the drag of the medium. They are part of the document: saved, shared, undoable.
import { TIPI_MEZZO, type ParametriScena as Parametri } from '../fisica/modello/scena';
import { formatta } from '../formato/formatta';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { CampoGrandezza } from './CampoGrandezza';
import { Scelta } from './campiIspettore';
import comuni from './comuni.module.css';
import { Dialogo } from './Dialogo';
import ispettore from './Ispettore.module.css';
import stili from './ParametriScena.module.css';

/** Gravity presets (SPEC §6.5), m/s². */
const PRESET_G: readonly (readonly [ChiaveTesto, number])[] = [
  ['scena.terra', 9.81],
  ['scena.luna', 1.62],
  ['scena.marte', 3.71],
  ['scena.assente', 0],
];

const scrivi = (r: (p: Parametri) => void) => useDocumento.getState().modifica((s) => r(s.parametri));

export function ParametriScena({
  aperta,
  onChiudi,
}: {
  readonly aperta: boolean;
  readonly onChiudi: () => void;
}) {
  const p = useDocumento((s) => s.documento.scena.parametri);
  return (
    <Dialogo aperto={aperta} titolo={t('scena.titolo')} chiudi={t('scena.chiudi')} onChiudi={onChiudi}>
      <div className={stili.campi}>
        <CampoGrandezza
          etichetta={t('scena.g')}
          valore={p.g}
          dimensione="accelerazione"
          vincolo="nonNegativo"
          onCambia={(v) => scrivi((x) => (x.g = v))}
        />
        <div className={stili.preset} role="group" aria-label={t('scena.preset')}>
          {PRESET_G.map(([chiave, g]) => (
            <button
              key={chiave}
              type="button"
              className={comuni.pulsante}
              aria-pressed={p.g === g}
              title={formatta(g, 'accelerazione').testo}
              onClick={() => scrivi((x) => (x.g = g))}
            >
              {t(chiave)}
            </button>
          ))}
        </div>
        <CampoGrandezza
          etichetta={t('scena.quotaZero')}
          valore={p.quotaZeroPotenziale}
          dimensione="lunghezza"
          onCambia={(v) => scrivi((x) => (x.quotaZeroPotenziale = v))}
        />
        <CampoGrandezza
          etichetta={t('scena.restituzione')}
          valore={p.restituzione}
          dimensione="adimensionale"
          vincolo="frazione"
          onCambia={(v) => scrivi((x) => (x.restituzione = v))}
        />
        <p className={ispettore.nota}>{t('scena.restituzioneNota')}</p>
        <Scelta
          etichetta={t('scena.mezzo')}
          valore={p.mezzo.tipo}
          opzioni={TIPI_MEZZO}
          testo={(m) => t(`scena.mezzo.${m}` as ChiaveTesto)}
          onCambia={(m) => scrivi((x) => (x.mezzo = { tipo: m, coefficiente: x.mezzo.coefficiente || 0.1 }))}
        />
        {p.mezzo.tipo !== 'nessuno' && (
          <CampoGrandezza
            etichetta={t(
              p.mezzo.tipo === 'lineare' ? 'scena.coefficienteLineare' : 'scena.coefficienteQuadratico',
            )}
            valore={p.mezzo.coefficiente}
            dimensione="adimensionale"
            vincolo="nonNegativo"
            onCambia={(v) => scrivi((x) => (x.mezzo.coefficiente = v))}
          />
        )}
      </div>
    </Dialogo>
  );
}
