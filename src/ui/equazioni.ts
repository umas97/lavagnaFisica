// Newton's second law by components with the numbers in (SPEC §8.4), as KaTeX source. Built from
// the Solution: the terms are the forces themselves, no symbolic algebra.
//   ΣF_x = P sin 30° − f_d = m a_x  →  19,6 N · sin 30° − 4,24 N = 2,00 kg · a_x  →  a_x = 2,78 m/s²
// Each force appears with the acute angle it makes with the axis: cos α up to 45°, sin(90° − α)
// beyond, as on the textbook's figure. Positive terms come first, as written on paper:
// «N − P cos 30°», not «−P cos 30° + N» (STATO.md decision 41).
import type { Esattezza } from '../fisica/esattezza';
import type { Vec2 } from '../fisica/modello/vettore';
import { formatta } from '../formato/formatta';
import type { Etichetta } from '../lavagna/etichette';

export interface Termine {
  readonly etichetta: Etichetta;
  readonly vettore: Vec2;
  readonly esattezza: Esattezza;
}

export interface Equazione {
  /** ΣF_x = … = m a_x */
  readonly simbolica: string;
  /** … with the numbers, or null if a force is undetermined. */
  readonly numerica: string | null;
  /** a_x = … */
  readonly risultato: string | null;
}

const GRADO = Math.PI / 180;

/** Number as KaTeX: decimal comma without the extra space, thin space before the unit. */
export function texNumero(testo: string): string {
  return testo
    .replace(/,/g, '{,}')
    .replace(/\u202f/g, '\\,')
    .replace(/\u00a0/g, '\\,')
    .replace(
      /·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/,
      (_m, e: string) =>
        `\\cdot 10^{${[...e].map((c) => ('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c) >= 0 ? String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)) : '-')).join('')}}`,
    )
    .replace(/−/g, '-')
    .replace(
      /([a-zA-Zµ/²³]+)$/,
      (u) => `\\mathrm{${u.replace('µ', '\\mu ').replace('²', '^2').replace('³', '^3')}}`,
    )
    .replace(/°/g, '^\\circ');
}

export function texSimbolo(e: Etichetta): string {
  const base = e.simbolo === 'ΣF' ? '\\Sigma F' : e.simbolo;
  return e.pedice ? `${base}_{\\mathrm{${e.pedice}}}` : base;
}

interface Proiezione {
  /** +1 / −1, or 0 when perpendicular. */
  readonly segno: number;
  /** '' (along the axis), '\\cos 30^\\circ', '\\sin 30^\\circ'. */
  readonly trig: string;
  readonly fattore: number;
}

/** How a force of direction `u` projects on an axis of direction `asse` (both unit). */
export function proiezione(u: Vec2, asse: Vec2): Proiezione {
  const c = u.x * asse.x + u.y * asse.y;
  if (Math.abs(c) < 1e-12) return { segno: 0, trig: '', fattore: 0 };
  const segno = c > 0 ? 1 : -1;
  const alfa = Math.acos(Math.min(1, Math.abs(c)));
  const gradi = Number((alfa / GRADO).toPrecision(12));
  if (gradi < 1e-9) return { segno, trig: '', fattore: 1 };
  // whole degrees as in the book (30°), otherwise three significant digits
  const testo = (g: number) =>
    Math.abs(g - Math.round(g)) < 1e-9
      ? `${Math.round(g)}^\\circ`
      : texNumero(formatta(g * GRADO, 'angolo', { cifre: 3 }).testo);
  if (gradi <= 45) return { segno, trig: `\\cos ${testo(gradi)}`, fattore: Math.abs(c) };
  return { segno, trig: `\\sin ${testo(90 - gradi)}`, fattore: Math.abs(c) };
}

/**
 * The equation along `asse` (unit vector) named `nome` ('x', 'y', "x'"). `massa` in kg,
 * `accelerazione` the body's acceleration component along the axis.
 */
export function equazione(
  termini: readonly Termine[],
  asse: Vec2,
  nome: string,
  massa: number,
  accelerazione: number,
  esattezzaA: Esattezza,
): Equazione {
  const parti: { segno: number; simbolo: string; numero: string }[] = [];
  let indeterminata = false;
  for (const t of termini) {
    const mod = Math.hypot(t.vettore.x, t.vettore.y);
    if (mod === 0) continue;
    const p = proiezione({ x: t.vettore.x / mod, y: t.vettore.y / mod }, asse);
    if (p.segno === 0) continue;
    if (t.esattezza !== 'esatta') indeterminata = true;
    const simbolo = texSimbolo(t.etichetta) + (p.trig ? `\\,${p.trig}` : '');
    const numero = texNumero(formatta(mod, 'forza').testo) + (p.trig ? `\\cdot ${p.trig}` : '');
    parti.push({ segno: p.segno, simbolo, numero });
  }
  // stable: within each sign the forces keep their order
  parti.sort((a, b) => (a.segno > 0 ? 0 : 1) - (b.segno > 0 ? 0 : 1));
  const somma = (campo: 'simbolo' | 'numero') =>
    parti.length === 0
      ? '0'
      : parti
          .map((p, i) => (i === 0 ? (p.segno < 0 ? '-' : '') : p.segno < 0 ? ' - ' : ' + ') + p[campo])
          .join('');
  const a = `a_{${nome}}`;
  const simbolica = `\\Sigma F_{${nome}} = ${somma('simbolo')} = m\\,${a}`;
  if (indeterminata || esattezzaA !== 'esatta') return { simbolica, numerica: null, risultato: null };
  const numerica = `${somma('numero')} = ${texNumero(formatta(massa, 'massa').testo)}\\cdot ${a}`;
  const risultato = `${a} = ${texNumero(formatta(accelerazione, 'accelerazione', { scala: 1 }).testo)}`;
  return { simbolica, numerica, risultato };
}

/**
 * Axes along an inclined surface of outward unit normal `n` (STATO.md decisions 32, 40): x′ along
 * the slope, down or up as the exercise chooses; y′ along the outward normal, as in the book.
 */
export function assiPiano(n: Vec2, verso: 'giu' | 'su'): [Vec2, Vec2] {
  const t = { x: n.y, y: -n.x };
  const scende = t.y < 0;
  const x = scende === (verso === 'giu') ? t : { x: -t.x, y: -t.y };
  return [x, n];
}
