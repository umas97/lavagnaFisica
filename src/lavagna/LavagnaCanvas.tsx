// The single React component that hosts the board (SPEC §4, §9). React never draws the board:
// the Lavagna controller owns the canvas. Around it React adds only what needs the DOM: the
// in-place text editor and a text description of the scene for screen readers (SPEC §16).
import { useCallback, useEffect, useState } from 'react';
import { isCorpo, type Oggetto } from '../fisica/modello/scena';
import { t, type ChiaveTesto } from '../i18n';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { impostaLavagnaAttiva } from './attiva';
import { mondoASchermo } from './camera';
import { Lavagna } from './Lavagna';
import stili from './LavagnaCanvas.module.css';
import { StatoSistema } from '../ui/StatoSistema';

function descrivi(o: Oggetto): string {
  const tipo = t(`oggetto.${o.tipo}` as ChiaveTesto);
  if (isCorpo(o)) return `${tipo} ${o.nome}`;
  if (o.tipo === 'testo') return `${tipo} «${o.testo}»`;
  return 'nome' in o ? o.nome : tipo;
}

/** Mounted with key = the text's id, so each text starts editing from its own content. */
function EditorTesto({ lavagna, id }: { readonly lavagna: Lavagna; readonly id: string }) {
  const testo = useDocumento((s) => s.documento.scena.oggetti.find((o) => o.id === id));
  const presentazione = useInterfaccia((s) => s.presentazione);
  const [valore, setValore] = useState(() => (testo?.tipo === 'testo' ? testo.testo : ''));

  if (!testo || testo.tipo !== 'testo') return null;
  const p = mondoASchermo(lavagna.camera(), testo.posizione);
  const dimensione = testo.dimensione * (presentazione ? 1.5 : 1);

  const conferma = () => {
    const doc = useDocumento.getState();
    const ui = useInterfaccia.getState();
    if (valore.trim() === '') {
      // an empty text is not left on the board
      doc.modifica((s) => {
        s.oggetti = s.oggetti.filter((o) => o.id !== testo.id);
      });
      ui.imposta({ testoInModifica: null, selezione: [] });
      return;
    }
    doc.modifica((s) => {
      const o = s.oggetti.find((x) => x.id === testo.id);
      if (o?.tipo === 'testo') o.testo = valore;
    });
    ui.imposta({ testoInModifica: null, strumento: 'selezione' });
  };

  return (
    <textarea
      // the user has just tapped here to write
      autoFocus
      className={stili.editor}
      style={{ left: p.x - 4, top: p.y - 4, fontSize: dimensione }}
      value={valore}
      placeholder={t('lavagna.testoSegnaposto')}
      aria-label={t('ispettore.testo')}
      rows={Math.max(1, valore.split('\n').length)}
      cols={Math.max(8, ...valore.split('\n').map((r) => r.length + 1))}
      onChange={(e) => setValore(e.target.value)}
      onBlur={conferma}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function LavagnaCanvas() {
  const [lavagna, setLavagna] = useState<Lavagna | null>(null);
  const oggetti = useDocumento((s) => s.documento.scena.oggetti);
  const strumento = useInterfaccia((s) => s.strumento);
  // re-render the text editor when the camera moves while it is open
  const [, setVersione] = useState(0);
  const inModifica = useInterfaccia((s) => s.testoInModifica);

  // a callback ref with cleanup (React 19): the controller lives exactly as long as the canvas
  const collega = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const l = new Lavagna(canvas);
    impostaLavagnaAttiva(l);
    setLavagna(l);
    return () => {
      impostaLavagnaAttiva(null);
      l.distruggi();
    };
  }, []);

  useEffect(() => {
    if (!inModifica) return;
    const via = useDocumento.subscribe(() => setVersione((v) => v + 1));
    return via;
  }, [inModifica]);

  const descrizione =
    oggetti.length === 0
      ? t('lavagna.vuota')
      : t('lavagna.contenuto', { elenco: oggetti.map(descrivi).join(', ') });

  return (
    <div className={stili.contenitore} data-strumento={strumento}>
      <canvas
        ref={collega}
        className={stili.canvas}
        role="img"
        aria-label={t('lavagna.descrizione')}
        aria-describedby="descrizione-lavagna"
        data-testid="lavagna"
      />
      <p id="descrizione-lavagna" className={stili.soloLettori} aria-live="polite">
        {descrizione}
      </p>
      {oggetti.length === 0 && <p className={stili.segnaposto}>{t('lavagna.suggerimento')}</p>}
      <StatoSistema />
      {lavagna && inModifica && <EditorTesto key={inModifica} lavagna={lavagna} id={inModifica} />}
    </div>
  );
}
