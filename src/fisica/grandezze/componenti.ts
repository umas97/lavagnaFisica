// Components of a vector on a system of axes rotated by `angolo` (SPEC §6.6, §8.1, test 18.1.14):
// x′ along (cos α, sin α), y′ along (−sin α, cos α).
import type { Vec2 } from '../modello/vettore';

export function componenti(v: Vec2, angolo: number): Vec2 {
  const c = Math.cos(angolo);
  const s = Math.sin(angolo);
  return { x: v.x * c + v.y * s, y: -v.x * s + v.y * c };
}
