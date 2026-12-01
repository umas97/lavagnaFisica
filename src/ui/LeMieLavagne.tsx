// «Le mie lavagne» (SPEC §10.1): the boards saved on this device, with preview, date, search,
// duplicate, delete (with confirmation) and import from a file.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { t } from '../i18n';
import { elencoVoci, eliminaVoce, type Sommario } from '../stato/archivio';
import { apriDaArchivio, duplicaVoce, nuovaLavagna } from '../stato/apri';
import { useDocumento } from '../stato/documento';
import { salvaOra } from '../stato/salvataggio';
import { mostraErroreDocumento } from './avvisi';
import { apriFile } from './azioniFile';
import comuni from './comuni.module.css';
import { Dialogo } from './Dialogo';
import { Icona } from './Icona';
import stili from './LeMieLavagne.module.css';

const FORMATO_DATA = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' });

function Anteprima({ dati }: { readonly dati: ArrayBuffer | undefined }) {
  const url = useMemo(
    () => (dati ? URL.createObjectURL(new Blob([dati], { type: 'image/png' })) : null),
    [dati],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url ? <img src={url} alt="" className={stili.anteprima} /> : <div className={stili.anteprima} />;
}

/** The open board is saved (with a fresh preview) before the list is read, so it shows up to date. */
async function leggiElenco(): Promise<Sommario[]> {
  await salvaOra({ anteprimaFresca: true });
  return elencoVoci();
}

/** Mounted only while the window is open, so its state starts fresh every time. */
function Contenuto({ onChiudi }: { readonly onChiudi: () => void }) {
  const [voci, setVoci] = useState<Sommario[] | null>(null);
  const [cerca, setCerca] = useState('');
  const [daEliminare, setDaEliminare] = useState<Sommario | null>(null);
  const corrente = useDocumento((s) => s.id);

  const ricarica = useCallback(() => leggiElenco().then(setVoci), []);

  useEffect(() => {
    let attuale = true;
    void leggiElenco().then((v) => attuale && setVoci(v));
    return () => {
      attuale = false;
    };
  }, []);

  const filtrate = (voci ?? []).filter((v) =>
    (v.titolo || t('barra.senzaTitolo')).toLowerCase().includes(cerca.trim().toLowerCase()),
  );

  const apri = async (id: string) => {
    const esito = await apriDaArchivio(id);
    if (!esito.ok) mostraErroreDocumento(esito.errore);
    onChiudi();
  };

  const elimina = async (v: Sommario) => {
    setDaEliminare(null);
    // the open board is replaced first, so the automatic save cannot write it back
    if (v.id === corrente) await nuovaLavagna();
    await eliminaVoce(v.id);
    setVoci(await elencoVoci());
  };

  return (
    <>
      <div className={stili.comandi}>
        <input
          type="search"
          className={stili.cerca}
          placeholder={t('lavagne.cerca')}
          aria-label={t('lavagne.cerca')}
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
        />
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.primario}`}
          onClick={() => {
            void nuovaLavagna();
            onChiudi();
          }}
        >
          {t('lavagne.nuova')}
        </button>
        <button
          type="button"
          className={comuni.pulsante}
          onClick={() => {
            onChiudi();
            void apriFile();
          }}
        >
          {t('lavagne.importa')}
        </button>
      </div>

      {voci && voci.length === 0 && <p className={stili.vuoto}>{t('lavagne.vuoto')}</p>}
      {voci && voci.length > 0 && filtrate.length === 0 && (
        <p className={stili.vuoto}>{t('lavagne.nessunRisultato')}</p>
      )}

      <ul className={stili.elenco}>
        {filtrate.map((v) => (
          <li key={v.id} className={stili.scheda} data-corrente={v.id === corrente}>
            <button type="button" className={stili.apri} onClick={() => void apri(v.id)}>
              <Anteprima dati={v.anteprima} />
              <span className={stili.nome}>{v.titolo || t('barra.senzaTitolo')}</span>
              <span className={`${comuni.etichetta} ${stili.data}`}>
                {v.id === corrente
                  ? t('lavagne.aperta')
                  : t('lavagne.modificata', { data: FORMATO_DATA.format(new Date(v.modificato)) })}
              </span>
            </button>
            {daEliminare?.id === v.id ? (
              <div
                className={stili.conferma}
                role="alertdialog"
                aria-label={t('lavagne.confermaElimina', { titolo: v.titolo })}
              >
                <p>{t('lavagne.confermaElimina', { titolo: v.titolo || t('barra.senzaTitolo') })}</p>
                <button
                  type="button"
                  className={`${comuni.pulsante} ${stili.pericolo}`}
                  onClick={() => void elimina(v)}
                >
                  {t('lavagne.confermaEliminaSi')}
                </button>
                <button type="button" className={comuni.pulsante} onClick={() => setDaEliminare(null)}>
                  {t('lavagne.confermaEliminaNo')}
                </button>
              </div>
            ) : (
              <div className={stili.azioni}>
                <button
                  type="button"
                  className={`${comuni.pulsante} ${comuni.icona}`}
                  aria-label={`${t('lavagne.duplica')}: ${v.titolo || t('barra.senzaTitolo')}`}
                  title={t('lavagne.duplica')}
                  onClick={() => void duplicaVoce(v.id, t('lavagne.copia')).then(ricarica)}
                >
                  <Icona nome="duplica" />
                </button>
                <button
                  type="button"
                  className={`${comuni.pulsante} ${comuni.icona}`}
                  aria-label={`${t('lavagne.elimina')}: ${v.titolo || t('barra.senzaTitolo')}`}
                  title={t('lavagne.elimina')}
                  onClick={() => setDaEliminare(v)}
                >
                  <Icona nome="elimina" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export function LeMieLavagne({
  aperta,
  onChiudi,
}: {
  readonly aperta: boolean;
  readonly onChiudi: () => void;
}) {
  return (
    <Dialogo
      aperto={aperta}
      titolo={t('lavagne.titolo')}
      chiudi={t('lavagne.chiudi')}
      onChiudi={onChiudi}
      largo
    >
      <Contenuto onChiudi={onChiudi} />
    </Dialogo>
  );
}
