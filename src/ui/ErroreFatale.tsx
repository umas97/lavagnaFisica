// Fatal React error: never a blank page (SPEC §10.2). Technical details go to the console and to
// "Copia i dettagli", never raw into the interface (SPEC §15).
// «Scarica la lavagna corrente» downloads the last automatic save, so the work can be rescued even
// when the interface cannot start.
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ESTENSIONE, MIME } from '../documento/tipi';
import { t } from '../i18n';
import { leggiUltima, leggiVoce } from '../stato/archivio';
import { nomeFile, scarica } from './fileLocali';
import stili from './ErroreFatale.module.css';
import comuni from './comuni.module.css';

interface Props {
  readonly children: ReactNode;
}

interface Stato {
  readonly errore: Error | null;
  readonly dettagli: string;
  readonly copiati: boolean;
}

export class ErroreFatale extends Component<Props, Stato> {
  override state: Stato = { errore: null, dettagli: '', copiati: false };

  static getDerivedStateFromError(errore: Error): Partial<Stato> {
    return { errore };
  }

  override componentDidCatch(errore: Error, info: ErrorInfo): void {
    console.error(errore, info.componentStack);
    const dettagli = [
      `${errore.name}: ${errore.message}`,
      errore.stack ?? '',
      info.componentStack ?? '',
      `Versione ${__APP_VERSION__} (${__BUILD_DATE__})`,
      navigator.userAgent,
    ].join('\n');
    this.setState({ dettagli });
  }

  private copia = (): void => {
    navigator.clipboard
      ?.writeText(this.state.dettagli)
      .then(() => this.setState({ copiati: true }))
      .catch(() => undefined);
  };

  private scaricaLavagna = (): void => {
    void (async () => {
      const id = await leggiUltima();
      const voce = id ? await leggiVoce(id) : undefined;
      if (voce) scarica(new Blob([voce.testo], { type: MIME }), nomeFile(voce.titolo, ESTENSIONE));
    })().catch((e: unknown) => console.error(e));
  };

  override render(): ReactNode {
    if (!this.state.errore) return this.props.children;
    return (
      <main className={stili.errore} role="alert">
        <h1>{t('errore.titolo')}</h1>
        <p>{t('errore.testo')}</p>
        <div className={stili.azioni}>
          <button
            type="button"
            className={`${comuni.pulsante} ${comuni.primario}`}
            onClick={() => location.reload()}
          >
            {t('errore.ricarica')}
          </button>
          <button type="button" className={comuni.pulsante} onClick={this.scaricaLavagna}>
            {t('errore.scarica')}
          </button>
          <button type="button" className={comuni.pulsante} onClick={this.copia}>
            {this.state.copiati ? t('errore.copiati') : t('errore.copiaDettagli')}
          </button>
        </div>
      </main>
    );
  }
}
