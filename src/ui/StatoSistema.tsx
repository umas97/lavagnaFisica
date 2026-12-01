// «Stato del sistema» (SPEC §8.4): in equilibrium or not, and the warnings of the solver (slack
// rope, statically indeterminate, impossible geometry), in plain Italian (SPEC §15).
import { useMemo } from 'react';
import type { Avviso } from '../fisica/soluzione';
import { formatta } from '../formato/formatta';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { useSoluzione } from '../stato/soluzione';
import stili from './StatoSistema.module.css';

export function StatoSistema() {
  const scena = useDocumento((s) => s.documento.scena);
  const sol = useSoluzione();
  const nomi = useMemo(() => new Map(scena.oggetti.map((o) => [o.id, 'nome' in o ? o.nome : ''])), [scena]);
  if (sol.corpi.size === 0) return null;

  const testoAvviso = (a: Avviso) =>
    t(`avviso.${a.tipo}` as ChiaveTesto, { nome: a.oggetti.map((id) => nomi.get(id) ?? '').join(' e ') });
  // the same warning once
  const avvisi = [...new Set(sol.avvisi.map(testoAvviso))];
  const mobili = [...sol.corpi].filter(([, c]) => !c.fisso);
  const inMoto = mobili.filter(([, c]) => c.accelerazione.x !== 0 || c.accelerazione.y !== 0);
  let riassunto = '';
  if (sol.valida && mobili.length > 0) {
    riassunto =
      inMoto.length === 0
        ? t('stato.equilibrio')
        : `${t('stato.nonEquilibrio')}: ${inMoto
            .map(
              ([id, c]) =>
                `a${nomi.get(id) ? `_${nomi.get(id)}` : ''} = ${formatta(Math.hypot(c.accelerazione.x, c.accelerazione.y), 'accelerazione').testo}`,
            )
            .join(', ')}`;
  }

  return (
    <div className={stili.stato} role="status" data-testid="stato-sistema" data-valida={sol.valida}>
      {riassunto && <p className={stili.riassunto}>{riassunto}</p>}
      {avvisi.map((a) => (
        <p key={a} className={stili.avviso}>
          {a}
        </p>
      ))}
    </div>
  );
}
