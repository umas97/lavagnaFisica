// Free-body diagram and equations of the selected body (SPEC §8.4). Axes: horizontal and
// vertical, or along the surface the body rests on (x′ along the slope, down or up as the
// exercise says, y′ along the normal), the ones the textbook uses to split the forces.
import { useEffect, useMemo, useRef, useState } from 'react';
import { indice } from '../fisica/geometria/agganci';
import type { Vec2 } from '../fisica/modello/vettore';
import { t } from '../i18n';
import { leggiColori } from '../lavagna/colori';
import { disegnaDiagramma } from '../lavagna/diagrammaCorpo';
import { etichette } from '../lavagna/etichette';
import { useDocumento } from '../stato/documento';
import { useSoluzione } from '../stato/soluzione';
import comuni from './comuni.module.css';
import { Scelta } from './campiIspettore';
import { assiPiano, equazione } from './equazioni';
import { Formula } from './Formula';
import stili from './Ispettore.module.css';

const LARGHEZZA = 260;
const ALTEZZA = 210;

export function DiagrammaCorpo({ id }: { readonly id: string }) {
  const scena = useDocumento((s) => s.documento.scena);
  const sol = useSoluzione();
  const corpo = indice(scena.oggetti).corpi.get(id);
  const nomi = useMemo(() => etichette(scena, sol), [scena, sol]);
  const [sulPiano, setSulPiano] = useState(true);
  const verso = useDocumento((s) => s.documento.scena.parametri.assiPiano);
  const tela = useRef<HTMLCanvasElement>(null);
  const forze = useMemo(
    () =>
      sol.forze
        .map((f, i) => ({
          tipo: f.tipo,
          vettore: f.vettore,
          etichetta: nomi[i]!,
          esattezza: f.esattezza,
          origine: f.origine,
        }))
        .filter((_f, i) => sol.forze[i]!.corpo === id),
    [sol, nomi, id],
  );
  // the surface it rests on: the first normal force from something that is not a body
  const normale = forze.find(
    (f) => f.tipo === 'normale' && !indice(scena.oggetti).corpi.has(f.origine ?? ''),
  );
  const modN = normale ? Math.hypot(normale.vettore.x, normale.vettore.y) : 1;
  const n = normale ? { x: normale.vettore.x / modN, y: normale.vettore.y / modN } : { x: 0, y: 1 };
  const inclinato = Math.abs(n.x) > 1e-9;
  const usaPiano = sulPiano && inclinato;
  const nomiAssi: [string, string] = usaPiano ? ["x'", "y'"] : ['x', 'y'];
  const assi: [Vec2, Vec2] = usaPiano
    ? assiPiano(n, verso)
    : [
        { x: 1, y: 0 },
        { x: 0, y: 1 },
      ];

  useEffect(() => {
    const c = tela.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !corpo) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = LARGHEZZA * dpr;
    c.height = ALTEZZA * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    disegnaDiagramma(ctx, LARGHEZZA, ALTEZZA, corpo, forze, leggiColori(c), {
      direzioni: assi,
      nomi: nomiAssi,
    });
  });

  const stato = sol.corpi.get(id);
  if (!corpo || !stato || stato.fisso || !sol.valida) return null;

  const equazioni = assi.map((u, k) =>
    equazione(
      forze,
      u,
      nomiAssi[k]!,
      corpo.massa,
      stato.accelerazione.x * u.x + stato.accelerazione.y * u.y,
      stato.esattezza,
    ),
  );

  return (
    <section className={stili.grandezze} aria-labelledby={`diagramma-${id}`}>
      <h3 id={`diagramma-${id}`} className={comuni.etichetta}>
        {t('ispettore.diagramma')}
      </h3>
      <canvas
        ref={tela}
        className={stili.diagramma}
        style={{ width: LARGHEZZA, height: ALTEZZA }}
        role="img"
        aria-label={t('ispettore.diagrammaDescrizione', { nome: corpo.nome })}
      />
      {inclinato && (
        <label className={stili.spunta}>
          <input type="checkbox" checked={sulPiano} onChange={(e) => setSulPiano(e.target.checked)} />
          {t('ispettore.assiPiano')}
        </label>
      )}
      {usaPiano && (
        <Scelta
          etichetta={t('ispettore.versoAssi')}
          valore={verso}
          opzioni={['giu', 'su'] as const}
          testo={(v) => t(`ispettore.versoAssi.${v}`)}
          onCambia={(v) => useDocumento.getState().modifica((s) => void (s.parametri.assiPiano = v))}
        />
      )}
      <h3 className={comuni.etichetta}>{t('ispettore.equazioni')}</h3>
      {equazioni.map((eq, k) => (
        <div key={k} className={stili.equazione} data-testid={`equazione-${k}`}>
          <Formula tex={eq.simbolica} />
          {eq.numerica && <Formula tex={eq.numerica} />}
          {eq.risultato && <Formula tex={eq.risultato} />}
        </div>
      ))}
    </section>
  );
}
