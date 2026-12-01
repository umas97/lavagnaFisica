// Camera of the infinite board (SPEC §9.1): world in metres with y up, screen in CSS pixels with
// y down. Pure functions on doubles: positions are converted point by point in JavaScript (never
// with a canvas transform holding huge numbers), so there is no loss of detail from a droplet to
// the Solar System.
import type { Vec2 } from '../fisica/modello/vettore';
import type { Camera as CameraDocumento } from '../documento/tipi';

/** Visible width limits (SPEC §9.1): from 0.1 mm to 10¹³ m across the screen. */
export const LARGHEZZA_MIN = 1e-4;
export const LARGHEZZA_MAX = 1e13;

export interface Camera {
  /** World point at the centre of the viewport, m. */
  readonly centro: Vec2;
  /** CSS pixels per metre. */
  readonly scala: number;
  /** Viewport size in CSS pixels. */
  readonly larghezza: number;
  readonly altezza: number;
}

export function cameraDaVista(vista: CameraDocumento, larghezza: number, altezza: number): Camera {
  const l = Math.max(1, larghezza);
  return { centro: vista.centro, scala: l / limitaLarghezza(vista.larghezza), larghezza: l, altezza };
}

export function vistaDaCamera(c: Camera): CameraDocumento {
  return { centro: c.centro, larghezza: c.larghezza / c.scala };
}

export function limitaLarghezza(larghezzaMondo: number): number {
  if (!Number.isFinite(larghezzaMondo) || larghezzaMondo <= 0) return 10;
  return Math.min(LARGHEZZA_MAX, Math.max(LARGHEZZA_MIN, larghezzaMondo));
}

export const larghezzaVisibile = (c: Camera): number => c.larghezza / c.scala;

export function mondoASchermo(c: Camera, p: Vec2): Vec2 {
  return {
    x: c.larghezza / 2 + (p.x - c.centro.x) * c.scala,
    y: c.altezza / 2 - (p.y - c.centro.y) * c.scala,
  };
}

export function schermoAMondo(c: Camera, s: Vec2): Vec2 {
  return {
    x: c.centro.x + (s.x - c.larghezza / 2) / c.scala,
    y: c.centro.y - (s.y - c.altezza / 2) / c.scala,
  };
}

/** Moves the view by a screen displacement (the content follows the finger). */
export function trascina(c: Camera, dxSchermo: number, dySchermo: number): Camera {
  return {
    ...c,
    centro: { x: c.centro.x - dxSchermo / c.scala, y: c.centro.y + dySchermo / c.scala },
  };
}

/** Zooms by `fattore` (> 1 enlarges) keeping the world point under screen point `s` fixed. */
export function zoomIntorno(c: Camera, s: Vec2, fattore: number): Camera {
  const larghezzaMondo = limitaLarghezza(larghezzaVisibile(c) / fattore);
  const scala = c.larghezza / larghezzaMondo;
  const fisso = schermoAMondo(c, s);
  return {
    ...c,
    scala,
    centro: {
      x: fisso.x - (s.x - c.larghezza / 2) / scala,
      y: fisso.y + (s.y - c.altezza / 2) / scala,
    },
  };
}

/**
 * The viewport changed size (window resized, inspector opened): the scale and the world point in
 * the top-left corner stay put, so nothing on the board moves or changes size.
 */
export function ridimensiona(c: Camera, larghezza: number, altezza: number): Camera {
  const angolo = schermoAMondo(c, { x: 0, y: 0 });
  const l = Math.max(1, larghezza);
  return {
    scala: c.scala,
    larghezza: l,
    altezza,
    centro: { x: angolo.x + l / 2 / c.scala, y: angolo.y - altezza / 2 / c.scala },
  };
}

export interface Riquadro {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Frames `r` with a margin of `margine` CSS px on every side (SPEC §9.1 «Inquadra tutto»). */
export function inquadra(c: Camera, r: Riquadro, margine = 48): Camera {
  const w = Math.max(r.max.x - r.min.x, LARGHEZZA_MIN);
  const h = Math.max(r.max.y - r.min.y, LARGHEZZA_MIN);
  const utileW = Math.max(1, c.larghezza - 2 * margine);
  const utileH = Math.max(1, c.altezza - 2 * margine);
  const scalaVoluta = Math.min(utileW / w, utileH / h);
  const scala = c.larghezza / limitaLarghezza(c.larghezza / scalaVoluta);
  return {
    ...c,
    scala,
    centro: { x: (r.min.x + r.max.x) / 2, y: (r.min.y + r.max.y) / 2 },
  };
}

/** The world rectangle visible on screen. */
export function riquadroVisibile(c: Camera): Riquadro {
  const a = schermoAMondo(c, { x: 0, y: c.altezza });
  const b = schermoAMondo(c, { x: c.larghezza, y: 0 });
  return { min: a, max: b };
}
