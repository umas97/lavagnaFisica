// Energy bars (SPEC §8.4): kinetic, potential by kind, dissipated, work of the applied forces and
// the total, updated during the simulation. One scale for all bars, which only grows during a
// simulation so the bars do not jump; zero is a line, negative values go below it.
import { energie, type Energie } from '../fisica/simulazione/energia';
import { statoIniziale } from '../fisica/simulazione/stato';
import { formatta } from '../formato/formatta';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { registroAttivo, useSimulazione } from '../stato/simulazione';
import type { Registro } from '../fisica/simulazione/registro';
import stili from './PannelloSimulazione.module.css';

interface Barra {
  readonly chiave: keyof Energie;
  readonly etichetta: ChiaveTesto;
  readonly colore: string;
}

const BARRE: readonly Barra[] = [
  { chiave: 'cinetica', etichetta: 'energia.cinetica', colore: 'var(--color-serie-3)' },
  { chiave: 'gravitazionale', etichetta: 'energia.gravitazionale', colore: 'var(--color-serie-1)' },
  { chiave: 'elastica', etichetta: 'energia.elastica', colore: 'var(--forza-elastica)' },
  { chiave: 'dissipata', etichetta: 'energia.dissipata', colore: 'var(--color-serie-4)' },
  { chiave: 'lavoro', etichetta: 'energia.lavoro', colore: 'var(--forza-applicata)' },
  { chiave: 'totale', etichetta: 'energia.totale', colore: 'var(--color-ink)' },
];

/** The largest value shown so far in each simulation: the bars' scale only grows with it. */
const massimi = new WeakMap<Registro, number>();

export function BarreEnergia() {
  const corrente = useSimulazione((s) => s.corrente);
  const scena = useDocumento((s) => s.documento.scena);
  const stato = corrente ?? statoIniziale(scena);
  const e = energie(stato);
  const conMolle = scena.oggetti.some((o) => o.tipo === 'molla');
  const conForze = scena.oggetti.some((o) => o.tipo === 'forza');
  const barre = BARRE.filter(
    (b) => (b.chiave !== 'elastica' || conMolle) && (b.chiave !== 'lavoro' || conForze),
  );
  // the scale only grows while a simulation runs; it starts again with it
  const registro = corrente ? registroAttivo() : null;
  const precedente = registro ? (massimi.get(registro) ?? 0) : 0;
  const massimo = Math.max(precedente, ...barre.map((b) => Math.abs(e[b.chiave])), 1e-12);
  if (registro) massimi.set(registro, massimo);
  const negativi = barre.some((b) => e[b.chiave] < 0);

  const L = 56;
  const H = 120;
  const zero = negativi ? H / 2 : H;
  const alto = negativi ? H / 2 : H;
  return (
    <figure className={stili.energia} aria-label={t('energia.titolo')} data-testid="barre-energia">
      <svg
        viewBox={`0 0 ${barre.length * L} ${H}`}
        className={stili.barre}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {barre.map((b, i) => {
          const v = e[b.chiave];
          const h = (Math.abs(v) / massimo) * alto;
          return (
            <rect
              key={b.chiave}
              x={i * L + 10}
              width={L - 20}
              y={v >= 0 ? zero - h : zero}
              height={h}
              fill={b.colore}
              opacity={b.chiave === 'totale' ? 0.35 : 0.85}
            />
          );
        })}
        <line
          x1={0}
          x2={barre.length * L}
          y1={zero}
          y2={zero}
          stroke="var(--color-ink-muted)"
          strokeWidth={1}
        />
      </svg>
      <dl className={stili.valoriEnergia} style={{ gridTemplateColumns: `repeat(${barre.length}, 1fr)` }}>
        {barre.map((b) => (
          <div key={b.chiave}>
            <dt>{t(b.etichetta)}</dt>
            <dd className={stili.valore}>{formatta(e[b.chiave], 'energia', { scala: massimo }).testo}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}
