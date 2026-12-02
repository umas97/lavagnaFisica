// Graphs in time (SPEC §8.4) with uPlot, loaded the first time a graph is shown: any scalar
// quantity or component of a body or of the system, several series together (one axis per unit),
// the time cursor as a vertical line, a click on the graph moves the time cursor there, CSV export.
import { useEffect, useMemo, useRef, useState } from 'react';
import type uPlotTipo from 'uplot';
import { isCorpo } from '../fisica/modello/scena';
import {
  CalcoloSerie,
  chiaveSerie,
  csv,
  dimensioneDi,
  GRANDEZZE_CORPO,
  GRANDEZZE_SISTEMA,
  type Serie,
} from '../fisica/simulazione/serie';
import type { Registro } from '../fisica/simulazione/registro';
import { DIMENSIONI } from '../formato/unita';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { registroAttivo, useSimulazione } from '../stato/simulazione';
import comuni from './comuni.module.css';
import { scarica } from './fileLocali';
import stili from './PannelloSimulazione.module.css';

type UPlot = typeof uPlotTipo;
let uPlot: UPlot | null = null;
let caricamento: Promise<UPlot> | null = null;
const carica = () => (caricamento ??= import('./grafico/uplotPigro').then((m) => (uPlot = m.default)));

const COLORI = [
  '--color-serie-2',
  '--color-serie-1',
  '--color-serie-3',
  '--color-serie-4',
  '--color-serie-5',
];
const MAX_SERIE = 5;

/** «v_A», «K», «a_x B»: the name of a series, with the body's name as a subscript. */
function nomeSerie(s: Serie, nomi: ReadonlyMap<string, string>): string {
  const base = t(`grafico.${s.grandezza}` as ChiaveTesto);
  if (s.corpo === null) return base;
  const nome = nomi.get(s.corpo) ?? '';
  return base.includes('_') ? `${base} ${nome}` : `${base}_${nome}`;
}

const unitaBase = (s: Serie) => DIMENSIONI[dimensioneDi(s)].base.simbolo;

function colore(i: number): string {
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue(COLORI[i % COLORI.length]!)
      .trim() || '#1f5fd6'
  );
}

export function Grafico() {
  const fotogramma = useSimulazione((s) => s.fotogramma);
  const fase = useSimulazione((s) => s.fase);
  const scena = useDocumento((s) => s.documento.scena);
  const scelte = useInterfaccia((s) => s.serieGrafico);
  const [libreria, setLibreria] = useState<UPlot | null>(() => uPlot);
  const contenitore = useRef<HTMLDivElement>(null);
  const grafico = useRef<uPlotTipo | null>(null);
  const calcolo = useRef<{ registro: Registro; c: CalcoloSerie } | null>(null);

  const nomi = useMemo(
    () =>
      new Map(
        scena.oggetti.map((o) => [
          o.id,
          isCorpo(o) ? o.nome : o.tipo === 'piano_inclinato' && o.cuneo ? o.cuneo.lettera : '',
        ]),
      ),
    [scena],
  );
  const mobili = useMemo(
    () => scena.oggetti.filter((o) => (isCorpo(o) && !o.fisso) || (o.tipo === 'piano_inclinato' && o.cuneo)),
    [scena],
  );
  const serie: readonly Serie[] = useMemo(() => {
    const valide = scelte.filter((s) => s.corpo === null || mobili.some((m) => m.id === s.corpo));
    if (valide.length > 0) return valide;
    const primo = mobili[0];
    return primo ? [{ corpo: primo.id, grandezza: 'v' }] : [{ corpo: null, grandezza: 'meccanica' }];
  }, [scelte, mobili]);

  useEffect(() => {
    if (!libreria) void carica().then((l) => setLibreria(() => l));
  }, [libreria]);

  // a new uPlot for each set of series; the data follows every frame
  const chiave = serie.map(chiaveSerie).join(' ');
  useEffect(() => {
    const el = contenitore.current;
    if (!libreria || !el) return;
    const unita = [...new Set(serie.map(unitaBase))];
    const opzioni: uPlotTipo.Options = {
      width: Math.max(200, el.clientWidth),
      height: 180,
      legend: { show: true, live: false },
      cursor: { drag: { x: false, y: false } },
      scales: { x: { time: false }, ...Object.fromEntries(unita.map((u) => [u, { auto: true }])) },
      axes: [
        { label: 't (s)', values: (_u, v) => v.map((x) => x.toLocaleString('it-IT')) },
        ...unita.map((u, i) => ({
          scale: u,
          label: u,
          side: i % 2 === 0 ? 3 : 1,
          values: (_u: uPlotTipo, v: number[]) => v.map((x) => x.toLocaleString('it-IT')),
        })),
      ],
      series: [
        {},
        ...serie.map((s, i) => ({
          label: `${nomeSerie(s, nomi)} (${unitaBase(s)})`,
          scale: unitaBase(s),
          stroke: colore(i),
          width: 2,
          points: { show: false },
        })),
      ],
      hooks: {
        draw: [
          (u: uPlotTipo) => {
            // the time cursor of the simulation, as a vertical line
            const tempo = useSimulazione.getState().corrente?.t;
            if (tempo === undefined) return;
            const x = Math.round(u.valToPos(tempo, 'x', true));
            const { ctx } = u;
            ctx.save();
            ctx.strokeStyle = getComputedStyle(document.documentElement)
              .getPropertyValue('--color-accent')
              .trim();
            ctx.lineWidth = 1.5 * devicePixelRatio;
            ctx.beginPath();
            ctx.moveTo(x, u.bbox.top);
            ctx.lineTo(x, u.bbox.top + u.bbox.height);
            ctx.stroke();
            ctx.restore();
          },
        ],
      },
    };
    const g = new libreria(opzioni, [[], ...serie.map(() => [])], el);
    grafico.current = g;
    const clic = () => {
      const left = g.cursor.left;
      if (left === undefined || left < 0) return;
      useSimulazione.getState().vaiA(g.posToVal(left, 'x'));
    };
    g.over.addEventListener('click', clic);
    // resized on the next frame, and only when the width really changed: resizing inside the
    // notification changes the layout again (a «ResizeObserver loop» in some browsers)
    let larghezza = g.width;
    let attesa = 0;
    const osservatore = new ResizeObserver(() => {
      cancelAnimationFrame(attesa);
      attesa = requestAnimationFrame(() => {
        const nuova = Math.max(200, el.clientWidth);
        if (nuova === larghezza) return;
        larghezza = nuova;
        g.setSize({ width: nuova, height: 180 });
      });
    });
    osservatore.observe(el);
    return () => {
      cancelAnimationFrame(attesa);
      osservatore.disconnect();
      g.destroy();
      grafico.current = null;
    };
    // the series are rebuilt when their keys change, not on every new array
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libreria, chiave, nomi]);

  useEffect(() => {
    const g = grafico.current;
    const registro = registroAttivo();
    if (!g) return;
    if (!registro) {
      g.setData([[], ...serie.map(() => [])]);
      calcolo.current = null;
      return;
    }
    if (calcolo.current?.registro !== registro) calcolo.current = { registro, c: new CalcoloSerie(registro) };
    const { tempi, valori } = calcolo.current.c.aggiorna(serie);
    g.setData([tempi, ...valori]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fotogramma, chiave, libreria]);

  const aggiungi = (valore: string) => {
    if (!valore) return;
    const [corpo, grandezza] = valore.split(':') as [string, string];
    const nuova = (corpo === '·' ? { corpo: null, grandezza } : { corpo, grandezza }) as Serie;
    if (serie.some((s) => chiaveSerie(s) === chiaveSerie(nuova))) return;
    useInterfaccia.getState().imposta({ serieGrafico: [...serie, nuova].slice(-MAX_SERIE) });
  };
  const togli = (s: Serie) =>
    useInterfaccia
      .getState()
      .imposta({ serieGrafico: serie.filter((x) => chiaveSerie(x) !== chiaveSerie(s)) });

  const esporta = () => {
    const registro = registroAttivo();
    if (!registro || !calcolo.current) return;
    const { tempi, valori } = calcolo.current.c.aggiorna(serie);
    const testo = csv(
      serie.map((s) => `${nomeSerie(s, nomi)} (${unitaBase(s)})`),
      tempi,
      valori,
    );
    const titolo = useDocumento.getState().documento.metadati.titolo || 'grafico';
    scarica(new Blob([testo], { type: 'text/csv' }), `${titolo}.csv`);
  };

  return (
    <div className={stili.grafico}>
      <div className={stili.sceltaSerie}>
        {serie.map((s) => (
          <button
            key={chiaveSerie(s)}
            type="button"
            className={stili.chip}
            aria-label={t('grafico.togli', { nome: nomeSerie(s, nomi) })}
            onClick={() => togli(s)}
          >
            {nomeSerie(s, nomi)} ×
          </button>
        ))}
        <select
          className={stili.aggiungi}
          value=""
          aria-label={t('grafico.aggiungi')}
          onChange={(e) => aggiungi(e.target.value)}
        >
          <option value="">{t('grafico.aggiungi')}</option>
          {mobili.map((m) => (
            <optgroup key={m.id} label={nomi.get(m.id) ?? m.id}>
              {GRANDEZZE_CORPO.map((g) => (
                <option key={g} value={`${m.id}:${g}`}>
                  {nomeSerie({ corpo: m.id, grandezza: g }, nomi)}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label={t('grafico.sistema')}>
            {GRANDEZZE_SISTEMA.map((g) => (
              <option key={g} value={`·:${g}`}>
                {t(`grafico.${g}` as ChiaveTesto)}
              </option>
            ))}
          </optgroup>
        </select>
        <button type="button" className={comuni.pulsante} onClick={esporta} disabled={fase === 'ferma'}>
          {t('grafico.csv')}
        </button>
      </div>
      <div ref={contenitore} className={stili.area} data-testid="grafico" />
      {fase === 'ferma' && <p className={stili.nota}>{t('grafico.vuoto')}</p>}
    </div>
  );
}
