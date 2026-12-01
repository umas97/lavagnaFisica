// Computed quantities of the selected body in the inspector (SPEC §8.4): every force with its
// value and exactness, the resultant ΣF = m·a and the acceleration. Read from the Solution.
import { useMemo } from 'react';
import { indice } from '../fisica/geometria/agganci';
import { formattaGrandezza } from '../formato/esattezza';
import { formatta } from '../formato/formatta';
import { t } from '../i18n';
import { etichette, type Etichetta } from '../lavagna/etichette';
import { useDocumento } from '../stato/documento';
import { useSoluzione } from '../stato/soluzione';
import comuni from './comuni.module.css';
import stili from './Ispettore.module.css';

export function Simbolo({ e }: { readonly e: Etichetta }) {
  return (
    <span className={stili.simbolo}>
      <i>{e.simbolo}</i>
      {e.pedice && <sub>{e.pedice}</sub>}
    </span>
  );
}

export function GrandezzeCorpo({ id }: { readonly id: string }) {
  const scena = useDocumento((s) => s.documento.scena);
  const sol = useSoluzione();
  const nomi = useMemo(() => etichette(scena, sol), [scena, sol]);
  const stato = sol.corpi.get(id);
  if (!stato) return null;
  const massa =
    indice(scena.oggetti).corpi.get(id)?.massa ??
    (scena.oggetti.find((o) => o.id === id && o.tipo === 'piano_inclinato') as { massa?: number } | undefined)
      ?.massa ??
    0;
  let scalaF = 0;
  for (const f of sol.forze) scalaF = Math.max(scalaF, Math.hypot(f.vettore.x, f.vettore.y));
  const a = stato.accelerazione;
  const modA = Math.hypot(a.x, a.y);
  const fermo = sol.valida && modA === 0;
  const righe = sol.forze.map((f, i) => ({ f, e: nomi[i]! })).filter((r) => r.f.corpo === id);

  return (
    <section className={stili.grandezze} aria-labelledby={`grandezze-${id}`}>
      <h3 id={`grandezze-${id}`} className={comuni.etichetta}>
        {t('ispettore.grandezze')}
      </h3>
      {stato.fisso ? (
        <p className={stili.nota}>{t('ispettore.corpoFisso')}</p>
      ) : (
        <p className={stili.statoCorpo} data-equilibrio={fermo}>
          {!sol.valida
            ? t('stato.nonValida')
            : fermo
              ? t('stato.equilibrioCorpo')
              : t('stato.nonEquilibrioCorpo')}
        </p>
      )}
      <table className={stili.tabella}>
        <tbody>
          {righe.map(({ f, e }, i) => {
            const v = formattaGrandezza(Math.hypot(f.vettore.x, f.vettore.y), f.esattezza, 'forza', {
              scala: scalaF,
            });
            const dir = Math.atan2(f.vettore.y, f.vettore.x);
            return (
              <tr key={i} data-esattezza={f.esattezza}>
                <th scope="row">
                  <Simbolo e={e} />
                </th>
                <td className={comuni.valore}>{v.testo}</td>
                <td className={`${comuni.valore} ${stili.direzione}`}>
                  {f.esattezza === 'esatta' && (f.vettore.x !== 0 || f.vettore.y !== 0)
                    ? formatta(dir, 'angolo').testo
                    : ''}
                </td>
              </tr>
            );
          })}
          {!stato.fisso && (
            <>
              <tr className={stili.somma}>
                <th scope="row">
                  <Simbolo e={{ simbolo: 'ΣF', pedice: '' }} />
                </th>
                <td className={comuni.valore}>
                  {formattaGrandezza(massa * modA, stato.esattezza, 'forza', { scala: scalaF }).testo}
                </td>
                <td />
              </tr>
              <tr>
                <th scope="row">
                  <Simbolo e={{ simbolo: 'a', pedice: '' }} />
                </th>
                <td className={comuni.valore}>
                  {formattaGrandezza(modA, stato.esattezza, 'accelerazione').testo}
                </td>
                <td className={`${comuni.valore} ${stili.direzione}`}>
                  {stato.esattezza === 'esatta' && modA > 0
                    ? formatta(Math.atan2(a.y, a.x), 'angolo').testo
                    : ''}
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <Simbolo e={{ simbolo: 'a', pedice: 'x' }} />, <Simbolo e={{ simbolo: 'a', pedice: 'y' }} />
                </th>
                <td className={comuni.valore} colSpan={2}>
                  {formattaGrandezza(a.x, stato.esattezza, 'accelerazione', { scala: modA }).testo};{' '}
                  {formattaGrandezza(a.y, stato.esattezza, 'accelerazione', { scala: modA }).testo}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
      {righe.some((r) => r.f.esattezza === 'indeterminata') && (
        <p className={stili.nota}>{t('avviso.iperstatico')}</p>
      )}
    </section>
  );
}
