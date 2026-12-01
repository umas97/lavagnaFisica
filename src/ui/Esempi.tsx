// «Esempi» (SPEC §10.1): the boards in esempi/, inside the bundle (they work offline). Opening one
// creates a new board, the example itself never changes.
import { leggiDocumento } from '../documento/file';
import { t } from '../i18n';
import { apriTesto } from '../stato/apri';
import { mostraErroreDocumento } from './avvisi';
import comuni from './comuni.module.css';
import { Dialogo } from './Dialogo';
import stili from './LeMieLavagne.module.css';

const FILE = import.meta.glob('../../esempi/*.lavagna', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Examples sorted by file name (the number of the book case), with their titles. */
export const ESEMPI = Object.entries(FILE)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([percorso, testo]) => {
    const letto = leggiDocumento(testo);
    return {
      nome: percorso.split('/').pop()!,
      testo,
      titolo: letto.ok ? letto.documento.metadati.titolo : percorso,
    };
  });

export function Esempi({ aperta, onChiudi }: { readonly aperta: boolean; readonly onChiudi: () => void }) {
  return (
    <Dialogo aperto={aperta} titolo={t('esempi.titolo')} chiudi={t('esempi.chiudi')} onChiudi={onChiudi}>
      <p className={stili.vuoto}>{t('esempi.spiegazione')}</p>
      <ul className={stili.elencoSemplice}>
        {ESEMPI.map((e) => (
          <li key={e.nome}>
            <button
              type="button"
              className={`${comuni.pulsante} ${stili.voceEsempio}`}
              onClick={() => {
                onChiudi();
                void apriTesto(e.testo, e.titolo).then((r) => {
                  if (!r.ok) mostraErroreDocumento(r.errore);
                });
              }}
            >
              {e.titolo}
            </button>
          </li>
        ))}
      </ul>
    </Dialogo>
  );
}
