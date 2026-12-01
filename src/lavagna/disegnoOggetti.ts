// Drawing of the single objects of the scene on the canvas (SPEC §6, §9). Every point goes
// through the camera in JavaScript doubles; the canvas only ever sees screen coordinates.
import type { Oggetto } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { mondoASchermo, type Camera } from './camera';
import type { Colori } from './colori';
import { forme, verticiPiano, type Forma } from './forme';

export interface Pennello {
  readonly ctx: CanvasRenderingContext2D;
  readonly camera: Camera;
  readonly colori: Colori;
  /** Line and label multiplier: 1, or 1.5 in presentation mode (SPEC §10.1). */
  readonly spessore: number;
}

/** Spacing of the hatch marks under surfaces, CSS px. */
const PASSO_TRATTEGGIO = 10;
/** Minimum radius of a point mass on screen, so it is always visible and pickable. */
const RAGGIO_MIN_PX = 4;

function percorsoForma(p: Pennello, f: Forma): void {
  const { ctx, camera } = p;
  const s = (q: Vec2) => mondoASchermo(camera, q);
  switch (f.tipo) {
    case 'cerchio': {
      const c = s(f.centro);
      ctx.arc(c.x, c.y, Math.max(RAGGIO_MIN_PX, f.raggio * camera.scala), 0, 2 * Math.PI);
      return;
    }
    case 'arco': {
      const c = s(f.centro);
      // screen y is flipped: world counter-clockwise is screen clockwise
      ctx.arc(c.x, c.y, f.raggio * camera.scala, -f.inizio, -f.fine, true);
      return;
    }
    case 'poligono':
    case 'polilinea':
      f.punti.forEach((q, i) => {
        const v = s(q);
        if (i === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      if (f.tipo === 'poligono') ctx.closePath();
      return;
    case 'orizzontale': {
      const y = s({ x: 0, y: f.quota }).y;
      ctx.moveTo(0, y);
      ctx.lineTo(camera.larghezza, y);
    }
  }
}

/** Path of the whole object (used for drawing and for the selection outline). */
export function percorso(p: Pennello, o: Oggetto, oggetti: readonly Oggetto[] = []): void {
  for (const f of forme(o, p.camera.scala, oggetti)) percorsoForma(p, f);
}

/** Hatch marks along the segment a→b on the side of `lato` (unit screen normal). */
function tratteggio(p: Pennello, a: Vec2, b: Vec2, lato: Vec2): void {
  const { ctx } = p;
  const lunghezza = Math.hypot(b.x - a.x, b.y - a.y);
  if (lunghezza < 1) return;
  const ux = (b.x - a.x) / lunghezza;
  const uy = (b.y - a.y) / lunghezza;
  const l = 8 * p.spessore;
  ctx.beginPath();
  for (let d = PASSO_TRATTEGGIO / 2; d < lunghezza; d += PASSO_TRATTEGGIO) {
    const x = a.x + ux * d;
    const y = a.y + uy * d;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (lato.x - ux) * l * 0.7, y + (lato.y - uy) * l * 0.7);
  }
  ctx.stroke();
}

function disegnaFreccia(p: Pennello, da: Vec2, a: Vec2, colore: string): void {
  const { ctx } = p;
  const s = mondoASchermo(p.camera, da);
  const e = mondoASchermo(p.camera, a);
  const l = Math.hypot(e.x - s.x, e.y - s.y);
  if (l < 0.5) return;
  const punta = Math.min(14 * p.spessore, l * 0.5);
  const ux = (e.x - s.x) / l;
  const uy = (e.y - s.y) / l;
  ctx.strokeStyle = colore;
  ctx.fillStyle = colore;
  ctx.lineWidth = 2 * p.spessore;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(e.x - ux * punta * 0.8, e.y - uy * punta * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(e.x, e.y);
  ctx.lineTo(e.x - ux * punta - uy * punta * 0.45, e.y - uy * punta + ux * punta * 0.45);
  ctx.lineTo(e.x - ux * punta + uy * punta * 0.45, e.y - uy * punta - ux * punta * 0.45);
  ctx.closePath();
  ctx.fill();
}

function disegnaSuperficie(p: Pennello, o: Oggetto): void {
  const { ctx, camera, colori } = p;
  ctx.lineWidth = 1.5 * p.spessore;
  ctx.strokeStyle = colori.superficieBordo;
  ctx.fillStyle = colori.superficie;
  switch (o.tipo) {
    case 'suolo': {
      const y = mondoASchermo(camera, { x: 0, y: o.quota }).y;
      if (y > camera.altezza + 20) return;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, Math.max(0, y), camera.larghezza, camera.altezza - Math.max(0, y));
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(camera.larghezza, y);
      ctx.stroke();
      ctx.lineWidth = 1;
      const ox = -(
        ((mondoASchermo(camera, { x: 0, y: 0 }).x % PASSO_TRATTEGGIO) + PASSO_TRATTEGGIO) %
        PASSO_TRATTEGGIO
      );
      tratteggio(p, { x: ox, y }, { x: camera.larghezza + PASSO_TRATTEGGIO, y }, { x: 0, y: 1 });
      return;
    }
    case 'piano_inclinato': {
      ctx.beginPath();
      percorso(p, o);
      ctx.fill();
      ctx.stroke();
      // a movable wedge shows its letter, the one in the subscripts (N_AB), at its centroid
      if (o.cuneo) {
        const v = verticiPiano(o);
        const c = mondoASchermo(camera, {
          x: (v[0].x + v[1].x + v[2].x) / 3,
          y: (v[0].y + v[1].y + v[2].y) / 3,
        });
        etichetta(p, o.cuneo.lettera, c);
      }
      return;
    }
    case 'parete':
    case 'segmento': {
      const [a, b] =
        o.tipo === 'segmento'
          ? [o.a, o.b]
          : o.lato === 'destra'
            ? [{ x: o.posizione.x, y: o.posizione.y + o.altezza }, o.posizione]
            : [o.posizione, { x: o.posizione.x, y: o.posizione.y + o.altezza }];
      const sa = mondoASchermo(camera, a);
      const sb = mondoASchermo(camera, b);
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y);
      ctx.lineTo(sb.x, sb.y);
      ctx.lineWidth = 2 * p.spessore;
      ctx.stroke();
      // hatch on the back: the free face is on the left of a→b in the world, which is the
      // right of a→b on the flipped screen
      const l = Math.hypot(sb.x - sa.x, sb.y - sa.y) || 1;
      ctx.lineWidth = 1;
      tratteggio(p, sa, sb, { x: (sb.y - sa.y) / l, y: -(sb.x - sa.x) / l });
      return;
    }
    case 'guida_circolare': {
      ctx.beginPath();
      percorso(p, o);
      ctx.lineWidth = 3 * p.spessore;
      ctx.stroke();
      return;
    }
    default:
  }
}

function etichetta(p: Pennello, testo: string, dove: Vec2): void {
  const { ctx, colori } = p;
  ctx.font = `600 ${Math.round(13 * p.spessore)}px ${colori.fontMono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colori.inchiostro;
  ctx.fillText(testo, dove.x, dove.y);
}

export function disegnaOggetto(p: Pennello, o: Oggetto): void {
  const { ctx, camera, colori } = p;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (o.tipo) {
    case 'punto':
    case 'disco':
    case 'blocco':
    case 'poligono': {
      ctx.beginPath();
      percorso(p, o);
      ctx.fillStyle = o.tipo === 'punto' ? colori.corpoBordo : colori.corpo;
      ctx.fill();
      ctx.lineWidth = 1.5 * p.spessore;
      ctx.strokeStyle = colori.corpoBordo;
      ctx.stroke();
      const c = mondoASchermo(camera, o.posizione);
      if (o.tipo === 'disco') {
        // a radius shows the orientation of the disc
        const r = o.raggio * camera.scala;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + r * Math.cos(o.angolo), c.y - r * Math.sin(o.angolo));
        ctx.stroke();
      }
      const dimensione = o.tipo === 'punto' ? 0 : Math.min(...rq(o, camera.scala));
      const sopra = o.tipo === 'punto' || dimensione < 28;
      const raggioPx =
        o.tipo === 'punto' ? Math.max(RAGGIO_MIN_PX, o.raggioGrafico * camera.scala) : dimensione / 2;
      etichetta(p, o.nome, sopra ? { x: c.x, y: c.y - raggioPx - 12 * p.spessore } : c);
      return;
    }
    case 'asta': {
      ctx.beginPath();
      percorso(p, o);
      ctx.fillStyle = colori.corpoBordo;
      ctx.fill();
      const c = mondoASchermo(camera, o.posizione);
      etichetta(p, o.nome, { x: c.x, y: c.y - 14 * p.spessore });
      return;
    }
    case 'tratto': {
      ctx.beginPath();
      percorso(p, o);
      ctx.strokeStyle = colori.annotazione[o.colore];
      ctx.lineWidth = o.spessore * p.spessore;
      ctx.stroke();
      return;
    }
    case 'freccia':
      disegnaFreccia(p, o.da, o.a, colori.annotazione[o.colore]);
      return;
    case 'testo': {
      const a = mondoASchermo(camera, o.posizione);
      const dimensione = o.dimensione * p.spessore;
      ctx.font = `${dimensione}px ${colori.fontTesto}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = colori.inchiostro;
      o.testo.split('\n').forEach((riga, i) => ctx.fillText(riga, a.x, a.y + i * dimensione * 1.3));
      return;
    }
    default:
      disegnaSuperficie(p, o);
  }
}

/** Screen size (w, h) of a body, for deciding where its name fits. */
function rq(o: Oggetto & { tipo: 'disco' | 'blocco' | 'poligono' }, scala: number): [number, number] {
  if (o.tipo === 'disco') return [2 * o.raggio * scala, 2 * o.raggio * scala];
  if (o.tipo === 'blocco') return [o.larghezza * scala, o.altezza * scala];
  const xs = o.vertici.map((v) => v.x);
  const ys = o.vertici.map((v) => v.y);
  return [(Math.max(...xs) - Math.min(...xs)) * scala, (Math.max(...ys) - Math.min(...ys)) * scala];
}

/** The foot vertex of an inclined plane on screen (used by the inspector's handles later). */
export function piedePiano(p: Pennello, o: Oggetto & { tipo: 'piano_inclinato' }): Vec2 {
  return mondoASchermo(p.camera, verticiPiano(o)[0]);
}
