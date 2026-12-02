// Trail of the trajectory (SPEC §8.4): the positions of the moving bodies from the start of the
// recording to the instant on screen, and optionally a dot at regular intervals of simulated time
// («stroboscopia»). Read from the recording of the simulation; drawn under the objects.
import { isCorpo } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import type { Registro } from '../fisica/simulazione/registro';
import { mondoASchermo, type Camera } from './camera';
import type { Pennello } from './disegnoOggetti';

/** Interval between the dots of the stroboscopic trail, s of simulated time. */
export const INTERVALLO_STROBO = 0.1;
/** At most this many points per trail (enough for a smooth line on any screen). */
const MAX_PUNTI = 2000;

export interface Scia {
  /** One polyline per moving body, world coordinates. */
  readonly tracce: readonly (readonly Vec2[])[];
  /** Dots at regular intervals, world coordinates (empty without the stroboscopic option). */
  readonly punti: readonly Vec2[];
}

export function sciaDi(registro: Registro, tempo: number, strobo: boolean): Scia {
  const ultimo = registro.cerca(tempo);
  if (ultimo < 1) return { tracce: [], punti: [] };
  const corpi = registro.ids.filter((id) => {
    const o = registro.iniziale.oggetti.find((x) => x.id === id);
    return o !== undefined && isCorpo(o);
  });
  const passo = Math.max(1, Math.ceil(ultimo / MAX_PUNTI));
  const tracce = corpi.map((id) => {
    const t: Vec2[] = [];
    for (let i = 0; i < ultimo; i += passo) t.push(registro.posizione(i, id)!);
    t.push(registro.posizione(ultimo, id)!);
    return t;
  });
  const punti: Vec2[] = [];
  if (strobo) {
    // the frame closest to each multiple of the interval
    const t0 = registro.tempo(0);
    for (let k = Math.ceil(t0 / INTERVALLO_STROBO); k * INTERVALLO_STROBO <= tempo + 1e-9; k++) {
      const i = registro.cerca(k * INTERVALLO_STROBO + 1e-9);
      for (const id of corpi) punti.push(registro.posizione(i, id)!);
    }
  }
  return { tracce, punti };
}

export function disegnaScia(p: Pennello, scia: Scia, camera: Camera, colore: string): void {
  const { ctx } = p;
  ctx.save();
  ctx.strokeStyle = colore;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5 * p.spessore;
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.beginPath();
  for (const traccia of scia.tracce) {
    traccia.forEach((q, i) => {
      const v = mondoASchermo(camera, q);
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
  }
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = colore;
  ctx.beginPath();
  const r = 3 * p.spessore;
  for (const q of scia.punti) {
    const v = mondoASchermo(camera, q);
    ctx.moveTo(v.x + r, v.y);
    ctx.arc(v.x, v.y, r, 0, 2 * Math.PI);
  }
  ctx.fill();
  ctx.restore();
}
