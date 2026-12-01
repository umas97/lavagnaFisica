// 2D vectors in world coordinates: metres, y pointing up (SPEC §6).
export interface Vec2 {
  x: number;
  y: number;
}

export const vec = (x: number, y: number): Vec2 => ({ x, y });
export const ZERO: Readonly<Vec2> = Object.freeze({ x: 0, y: 0 });

export const somma = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const differenza = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scala = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k });
export const prodottoScalare = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
/** z component of the cross product a × b. */
export const prodottoVettoriale = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const modulo = (a: Vec2): number => Math.hypot(a.x, a.y);
export const distanza = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Rotates `a` counter-clockwise by `angolo` radians around the origin. */
export function ruota(a: Vec2, angolo: number): Vec2 {
  const c = Math.cos(angolo);
  const s = Math.sin(angolo);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}
