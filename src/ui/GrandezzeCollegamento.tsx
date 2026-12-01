// Computed force of a rope, rod or spring in the inspector (SPEC §8.4): the tension is the same
// all along an ideal rope, so one value says it.
import { formattaGrandezza } from '../formato/esattezza';
import { t } from '../i18n';
import { useSoluzione } from '../stato/soluzione';
import comuni from './comuni.module.css';
import { Simbolo } from './GrandezzeCorpo';
import stili from './Ispettore.module.css';

export function GrandezzeCollegamento({
  id,
  tipo,
}: {
  readonly id: string;
  readonly tipo: 'fune' | 'asta_rigida' | 'molla';
}) {
  const sol = useSoluzione();
  const f = sol.forze.find((x) => x.origine === id);
  const allentata = sol.avvisi.some((a) => a.tipo === 'fune_allentata' && a.oggetti.includes(id));
  let testo: string;
  if (!sol.valida) testo = formattaGrandezza(0, 'non_valida', 'forza').testo;
  else if (!f) testo = allentata || tipo === 'molla' ? formattaGrandezza(0, 'esatta', 'forza').testo : '';
  else testo = formattaGrandezza(Math.hypot(f.vettore.x, f.vettore.y), f.esattezza, 'forza').testo;
  if (!testo) return null;
  return (
    <section className={stili.grandezze}>
      <h3 className={comuni.etichetta}>{t('ispettore.grandezze')}</h3>
      <table className={stili.tabella}>
        <tbody>
          <tr>
            <th scope="row">
              <Simbolo e={tipo === 'molla' ? { simbolo: 'F', pedice: 'el' } : { simbolo: 'T', pedice: '' }} />
            </th>
            <td className={comuni.valore}>{testo}</td>
          </tr>
        </tbody>
      </table>
      {allentata && <p className={stili.nota}>{t('ispettore.funeAllentata')}</p>}
    </section>
  );
}
