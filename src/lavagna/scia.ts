// Trail of the trajectory (SPEC §8.4): the positions of the moving bodies from the start of the
// recording to the instant on screen, and optionally a dot at regular intervals of simulated time
// («stroboscopia»). Read from the recording of the simulation; drawn under the objects. Drawn
// every frame while simulating, so it reads the recording directly, without building points.
import { isCorpo } from '../fisica/modello/scena';
import type { Registro } from '../fisica/simulazione/registro';
import type { Pennello } from './disegnoOggetti';

/** Interval between the dots of the stroboscopic trail, s of simulated time. */
export const INTERVALLO_STROBO = 0.1;
/** At most this many points per trail (enough for a smooth line on any screen). */
const MAX_PUNTI = 2000;

export interface Scia {
  readonly registro: Registro;
  /** Last frame of the trail (the instant on screen). */
  readonly ultimo: number;
  /** Frames between two points of the line. */
  readonly passo: number;
  /** Places of the bodies in the recording (movable wedges leave no trail). */
  readonly posti: readonly number[];
  /** Frames of the stroboscopic dots (empty without the option). */
  readonly strobo: readonly number[];
}

export function sciaDi(registro: Registro, tempo: number, strobo: boolean): Scia | null {
  const ultimo = registro.cerca(tempo);
  if (ultimo < 1) return null;
  const posti: number[] = [];
  for (const id of registro.ids) {
    const o = registro.iniziale.oggetti.find((x) => x.id === id);
    const k = registro.postoDi(id);
    if (o && isCorpo(o) && k !== undefined) posti.push(k);
  }
  const fotogrammi: number[] = [];
  if (strobo) {
    // the frame closest to each multiple of the interval
    const t0 = registro.tempo(0);
    for (let k = Math.ceil(t0 / INTERVALLO_STROBO); k * INTERVALLO_STROBO <= tempo + 1e-9; k++)
      fotogrammi.push(registro.cerca(k * INTERVALLO_STROBO + 1e-9));
  }
  return { registro, ultimo, passo: Math.max(1, Math.ceil(ultimo / MAX_PUNTI)), posti, strobo: fotogrammi };
}

const ALFA_LINEA = 0.55;
const ALFA_PUNTI = 0.9;

/**
 * Draws a trail. The line grows by a few segments a frame while thousands are already on screen:
 * what is drawn stays on a canvas of its own, and only the new segments are added. It starts over
 * when the view, the size, the colours or the recording change, or the time goes back.
 */
export class CacheScia {
  private tela: HTMLCanvasElement | null = null;
  private chiave = '';
  private registro: Registro | null = null;
  /** Time of the last frame already on the cached canvas, −∞ when empty. */
  private tempoFino = -Infinity;

  disegna(p: Pennello, scia: Scia, colore: string): void {
    const { ctx, camera } = p;
    const { registro: r, ultimo, passo } = scia;
    const larghezza = ctx.canvas.width;
    const altezza = ctx.canvas.height;
    const dpr = larghezza / Math.max(1, camera.larghezza);
    const sx = (x: number) => camera.larghezza / 2 + (x - camera.centro.x) * camera.scala;
    const sy = (y: number) => camera.altezza / 2 - (y - camera.centro.y) * camera.scala;
    const chiave = [
      camera.centro.x,
      camera.centro.y,
      camera.scala,
      larghezza,
      altezza,
      colore,
      p.spessore,
    ].join();
    const tempoUltimo = r.tempo(ultimo);
    if (chiave !== this.chiave || r !== this.registro || tempoUltimo < this.tempoFino || !this.tela) {
      this.tela ??= document.createElement('canvas');
      this.tela.width = larghezza;
      this.tela.height = altezza;
      this.chiave = chiave;
      this.registro = r;
      this.tempoFino = -Infinity;
    }
    const tela = this.tela;
    const c = tela.getContext('2d')!;
    // the new segments, on the cached canvas, opaque (the transparency goes on when it is drawn)
    const da = this.tempoFino === -Infinity ? 0 : r.cerca(this.tempoFino);
    let fino = da;
    while (fino + passo <= ultimo) fino += passo;
    if (fino > da) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.strokeStyle = colore;
      c.lineWidth = 1.5 * p.spessore;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.beginPath();
      for (const k of scia.posti) {
        c.moveTo(sx(r.x(da, k)), sy(r.y(da, k)));
        for (let i = da + passo; i <= fino; i += passo) c.lineTo(sx(r.x(i, k)), sy(r.y(i, k)));
      }
      c.stroke();
      this.tempoFino = r.tempo(fino);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = ALFA_LINEA;
    ctx.drawImage(tela, 0, 0);
    ctx.restore();
    // the last piece, up to the instant on screen, and the stroboscopic dots
    ctx.save();
    ctx.strokeStyle = colore;
    ctx.globalAlpha = ALFA_LINEA;
    ctx.lineWidth = 1.5 * p.spessore;
    ctx.lineCap = 'round';
    ctx.setLineDash([]);
    ctx.beginPath();
    for (const k of scia.posti) {
      ctx.moveTo(sx(r.x(fino, k)), sy(r.y(fino, k)));
      ctx.lineTo(sx(r.x(ultimo, k)), sy(r.y(ultimo, k)));
    }
    ctx.stroke();
    ctx.globalAlpha = ALFA_PUNTI;
    ctx.fillStyle = colore;
    ctx.beginPath();
    const raggio = 3 * p.spessore;
    for (const i of scia.strobo)
      for (const k of scia.posti) {
        const x = sx(r.x(i, k));
        const y = sy(r.y(i, k));
        ctx.moveTo(x + raggio, y);
        ctx.arc(x, y, raggio, 0, 2 * Math.PI);
      }
    ctx.fill();
    ctx.restore();
  }
}
