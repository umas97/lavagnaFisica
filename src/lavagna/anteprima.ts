// Pictures of the scene drawn off screen: the small preview of the boards list (SPEC §12.2) and
// the PNG export of the whole scene at high resolution (SPEC §12.3).
import type { Scena } from '../fisica/modello/scena';
import { cameraDaVista, inquadra, type Camera } from './camera';
import type { Colori } from './colori';
import { disegnaLavagna } from './disegno';
import { riquadro, unisciRiquadri } from './forme';

/** A camera of w×h CSS px framing every object of the scene (or `riserva` if it is empty). */
function cameraPer(scena: Scena, w: number, h: number, riserva: Camera, margine: number): Camera {
  const base = cameraDaVista({ centro: riserva.centro, larghezza: riserva.larghezza / riserva.scala }, w, h);
  const r = unisciRiquadri(scena.oggetti.map((o) => riquadro(o, base.scala)));
  if (!r) return base;
  const prima = inquadra(base, r, margine);
  return inquadra(prima, unisciRiquadri(scena.oggetti.map((o) => riquadro(o, prima.scala))) ?? r, margine);
}

export interface OpzioniImmagine {
  readonly larghezza: number;
  readonly altezza: number;
  /** Pixels per CSS px (2 for a sharp export). */
  readonly densita: number;
  readonly griglia: boolean;
  /** Frame the whole scene (true) or keep the given camera. */
  readonly tutta: boolean;
}

export function immagine(
  scena: Scena,
  colori: Colori,
  camera: Camera,
  o: OpzioniImmagine,
): Promise<Blob | undefined> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(o.larghezza * o.densita);
  canvas.height = Math.round(o.altezza * o.densita);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(undefined);
  ctx.setTransform(o.densita, 0, 0, o.densita, 0, 0);
  const cam = o.tutta
    ? cameraPer(scena, o.larghezza, o.altezza, camera, Math.min(o.larghezza, o.altezza) * 0.08)
    : { ...camera, larghezza: o.larghezza, altezza: o.altezza };
  disegnaLavagna(ctx, cam, colori, scena, {
    selezione: new Set(),
    rettangolo: null,
    tratto: null,
    legame: null,
    guida: null,
    grigliaVisibile: o.griglia,
    spessore: 1,
    barraDiScala: o.griglia,
    grandezze: { forze: false, risultante: false, accelerazioni: false, scalaBloccata: null },
  });
  return new Promise((ok) => canvas.toBlob((b) => ok(b ?? undefined), 'image/png'));
}
