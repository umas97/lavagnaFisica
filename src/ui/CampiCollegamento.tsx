// Inspector fields of links and applied forces (SPEC §6.3, §6.4).
import type { Collegamento } from '../fisica/modello/collegamenti';
import { t } from '../i18n';
import { cambia, CampoNome, Numero, Spunta } from './campiIspettore';
import stili from './Ispettore.module.css';

export function CampiCollegamento({ o }: { readonly o: Collegamento }) {
  const id = o.id;
  switch (o.tipo) {
    case 'molla':
      return (
        <>
          <CampoNome o={o} />
          <Numero
            id={id}
            chiave="ispettore.k"
            valore={o.k}
            dimensione="costanteElastica"
            vincolo="positivo"
            scrivi={(b, v) => void (b.tipo === 'molla' && (b.k = v))}
          />
          <Numero
            id={id}
            chiave="ispettore.lunghezzaRiposo"
            valore={o.lunghezzaRiposo}
            dimensione="lunghezza"
            vincolo="nonNegativo"
            scrivi={(b, v) => void (b.tipo === 'molla' && (b.lunghezzaRiposo = v))}
          />
        </>
      );
    case 'asta_rigida':
      return (
        <>
          <CampoNome o={o} />
          <p className={stili.nota}>{t('ispettore.lunghezzaSegue')}</p>
        </>
      );
    case 'carrucola':
      return (
        <>
          <CampoNome o={o} />
          <Numero
            id={id}
            chiave="ispettore.raggio"
            valore={o.raggio}
            dimensione="lunghezza"
            vincolo="positivo"
            scrivi={(b, v) => void (b.tipo === 'carrucola' && (b.raggio = v))}
          />
          <p className={stili.nota}>{t('ispettore.carrucolaIdeale')}</p>
        </>
      );
    case 'fune':
      return (
        <>
          <CampoNome o={o} />
          <p className={stili.nota}>{t('ispettore.funeIdeale')}</p>
        </>
      );
    case 'forza':
      return (
        <>
          <CampoNome o={o} />
          <Numero
            id={id}
            chiave="ispettore.modulo"
            valore={o.modulo}
            dimensione="forza"
            vincolo="nonNegativo"
            scrivi={(b, v) => void (b.tipo === 'forza' && (b.modulo = v))}
          />
          <Numero
            id={id}
            chiave="ispettore.direzione"
            valore={o.angolo}
            dimensione="angolo"
            scrivi={(b, v) => void (b.tipo === 'forza' && (b.angolo = v))}
          />
          <Spunta
            etichetta={t('ispettore.aGradini')}
            valore={o.intervallo !== undefined}
            onCambia={(v) =>
              cambia(id, (b) => {
                if (b.tipo !== 'forza') return;
                if (v) b.intervallo = { da: 0, a: 1 };
                else delete b.intervallo;
              })
            }
          />
          {o.intervallo && (
            <div className={stili.coppia}>
              <Numero
                id={id}
                chiave="ispettore.da"
                valore={o.intervallo.da}
                dimensione="tempo"
                vincolo="nonNegativo"
                scrivi={(b, v) => {
                  if (b.tipo !== 'forza' || !b.intervallo) return;
                  // the window never becomes empty: the end moves along keeping its length
                  const durata = b.intervallo.a === null ? null : b.intervallo.a - b.intervallo.da;
                  b.intervallo = { da: v, a: durata === null ? null : v + durata };
                }}
              />
              <Numero
                id={id}
                chiave="ispettore.a"
                valore={o.intervallo.a ?? o.intervallo.da}
                dimensione="tempo"
                vincolo={{ min: o.intervallo.da, max: Infinity }}
                scrivi={(b, v) => void (b.tipo === 'forza' && b.intervallo && (b.intervallo.a = v))}
              />
            </div>
          )}
        </>
      );
  }
}
