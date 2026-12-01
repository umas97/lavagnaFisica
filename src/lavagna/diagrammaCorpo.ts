// Free-body diagram (SPEC §8.4): the body alone, every force applied at its centre (the true
// point arrives with Phase 4), in the colours and with the labels of the board, scaled so that
// the largest force fills the picture.
import type { Corpo } from '../fisica/modello/corpi';
import type { Vec2 } from '../fisica/modello/vettore';
import type { Etichetta } from './etichette';
import type { Colori } from './colori';
import { cameraDaVista, mondoASchermo } from './camera';
import { disegnaOggetto, type Pennello } from './disegnoOggetti';
import { etichetta, freccia } from './disegnoFisica';
import type { TipoForza } from '../fisica/soluzione';
import type { Esattezza } from '../fisica/esattezza';

export interface ForzaDiagramma {
  readonly tipo: TipoForza;
  readonly vettore: Vec2;
  readonly etichetta: Etichetta;
  readonly esattezza: Esattezza;
}

export function disegnaDiagramma(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  corpo: Corpo,
  forze: readonly ForzaDiagramma[],
  colori: Colori,
  assi: { direzioni: readonly [Vec2, Vec2]; nomi: [string, string] } | null,
): void {
  ctx.fillStyle = colori.fondo;
  ctx.fillRect(0, 0, w, h);
  // the body takes about a fifth of the picture, whatever its real size
  const misura =
    corpo.tipo === 'blocco'
      ? Math.max(corpo.larghezza, corpo.altezza)
      : corpo.tipo === 'disco'
        ? 2 * corpo.raggio
        : corpo.tipo === 'asta'
          ? corpo.lunghezza
          : corpo.tipo === 'punto'
            ? 2 * corpo.raggioGrafico
            : 1;
  const camera = cameraDaVista(
    { centro: corpo.posizione, larghezza: (misura * w) / (0.22 * Math.min(w, h)) },
    w,
    h,
  );
  const p: Pennello = { ctx, camera, colori, spessore: 1 };
  const c = mondoASchermo(camera, corpo.posizione);
  if (assi) {
    // dashed axes through the centre, as on the textbook's figure
    ctx.strokeStyle = colori.inchiostroTenue;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    const l = Math.min(w, h) * 0.46;
    for (const k of [0, 1] as const) {
      const nome = assi.nomi[k];
      const ux = assi.direzioni[k].x;
      const uy = -assi.direzioni[k].y;
      ctx.beginPath();
      ctx.moveTo(c.x - ux * l, c.y - uy * l);
      ctx.lineTo(c.x + ux * l, c.y + uy * l);
      ctx.stroke();
      ctx.fillStyle = colori.inchiostroTenue;
      ctx.font = `italic 13px ${colori.fontTesto}`;
      ctx.fillText(nome, c.x + ux * (l + 4) - 4, c.y + uy * (l + 4));
    }
    ctx.setLineDash([]);
  }
  disegnaOggetto(p, { ...corpo, nome: '' });
  const fMax = Math.max(0, ...forze.map((f) => Math.hypot(f.vettore.x, f.vettore.y)));
  if (fMax === 0) return;
  const pxN = (Math.min(w, h) * 0.38) / fMax;
  for (const f of forze) {
    const v = { x: f.vettore.x * pxN, y: -f.vettore.y * pxN };
    if (Math.hypot(v.x, v.y) < 0.5) continue;
    const colore = colori.forza[f.tipo];
    const attrito = f.tipo === 'attrito_statico' || f.tipo === 'attrito_dinamico';
    const e = freccia(p, c, v, colore, attrito ? 'tratteggio' : 'pieno');
    etichetta(p, f.etichetta, e, v, colore, f.esattezza === 'indeterminata');
  }
}
