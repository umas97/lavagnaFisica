// Dense linear algebra for the small systems of the solver (SPEC §7.2: up to ~100 unknowns).
// A one-sided Jacobi SVD gives, in one robust routine, the least-squares minimum-norm solution,
// the numerical rank and the null space needed to detect statically indeterminate systems
// (SPEC §7.3). Deterministic: fixed sweep order, no randomness.

export type Matrice = number[][];

export function zeri(righe: number, colonne: number): Matrice {
  return Array.from({ length: righe }, () => new Array<number>(colonne).fill(0));
}

export function trasposta(a: Matrice, colonne = a[0]?.length ?? 0): Matrice {
  const t = zeri(colonne, a.length);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < colonne; j++) t[j]![i] = a[i]![j]!;
  return t;
}

export function perVettore(a: Matrice, x: readonly number[]): number[] {
  return a.map((riga) => riga.reduce((s, v, j) => s + v * x[j]!, 0));
}

export function norma(x: readonly number[]): number {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s);
}

export interface Svd {
  /** m×k, orthonormal columns. */
  readonly u: Matrice;
  /** k singular values, not sorted. */
  readonly s: number[];
  /** n×k... stored as n×n: columns are right singular vectors. */
  readonly v: Matrice;
}

/**
 * SVD of an m×n matrix by one-sided Jacobi rotations on the columns. Returns A·V = U·diag(s)
 * with V n×n orthogonal; columns of U for zero singular values are zero.
 */
export function svd(a: Matrice, colonne = a[0]?.length ?? 0): Svd {
  const m = a.length;
  const n = colonne;
  const w = a.map((r) => [...r]); // working copy, columns rotate
  const v = zeri(n, n);
  for (let i = 0; i < n; i++) v[i]![i] = 1;
  for (let giro = 0; giro < 60; giro++) {
    let ruotato = false;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        let alfa = 0;
        let beta = 0;
        let gamma = 0;
        for (let i = 0; i < m; i++) {
          const wp = w[i]![p]!;
          const wq = w[i]![q]!;
          alfa += wp * wp;
          beta += wq * wq;
          gamma += wp * wq;
        }
        if (gamma === 0 || Math.abs(gamma) <= 1e-15 * Math.sqrt(alfa * beta)) continue;
        ruotato = true;
        const zeta = (beta - alfa) / (2 * gamma);
        const t = Math.sign(zeta || 1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = c * t;
        for (let i = 0; i < m; i++) {
          const wp = w[i]![p]!;
          const wq = w[i]![q]!;
          w[i]![p] = c * wp - s * wq;
          w[i]![q] = s * wp + c * wq;
        }
        for (let i = 0; i < n; i++) {
          const vp = v[i]![p]!;
          const vq = v[i]![q]!;
          v[i]![p] = c * vp - s * vq;
          v[i]![q] = s * vp + c * vq;
        }
      }
    }
    if (!ruotato) break;
  }
  const s: number[] = [];
  const u = zeri(m, n);
  for (let j = 0; j < n; j++) {
    let nj = 0;
    for (let i = 0; i < m; i++) nj += w[i]![j]! ** 2;
    nj = Math.sqrt(nj);
    s.push(nj);
    if (nj > 0) for (let i = 0; i < m; i++) u[i]![j] = w[i]![j]! / nj;
  }
  return { u, s, v };
}

/** Singular values below this fraction of the largest are zero (numerical rank). */
export const TOLLERANZA_RANGO = 1e-10;

export interface MinimiQuadrati {
  readonly x: number[];
  /** Numerical rank of A. */
  readonly rango: number;
  /** ‖A x − b‖. */
  readonly residuo: number;
}

/** Minimum-norm least-squares solution of A x = b (A m×n). */
export function minimiQuadrati(
  a: Matrice,
  b: readonly number[],
  colonne = a[0]?.length ?? 0,
): MinimiQuadrati {
  const n = colonne;
  if (n === 0) return { x: [], rango: 0, residuo: norma(b) };
  const { u, s, v } = svd(a, n);
  const massimo = Math.max(0, ...s);
  const soglia = massimo * TOLLERANZA_RANGO;
  const x = new Array<number>(n).fill(0);
  let rango = 0;
  for (let k = 0; k < n; k++) {
    if (!(s[k]! > soglia)) continue;
    rango++;
    let utb = 0;
    for (let i = 0; i < a.length; i++) utb += u[i]![k]! * b[i]!;
    const c = utb / s[k]!;
    for (let i = 0; i < n; i++) x[i]! += c * v[i]![k]!;
  }
  const r = perVettore(a, x).map((ax, i) => ax - b[i]!);
  return { x, rango, residuo: norma(r) };
}

/**
 * Orthonormal basis of the null space of A (m×n): vectors z with A z = 0, as rows. Used to find
 * the constraint forces that the equations cannot determine (SPEC §7.3).
 */
export function nucleo(a: Matrice, colonne = a[0]?.length ?? 0): number[][] {
  const n = colonne;
  if (n === 0) return [];
  if (a.length === 0)
    return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const { s, v } = svd(a, n);
  const massimo = Math.max(0, ...s);
  const soglia = massimo * TOLLERANZA_RANGO;
  const base: number[][] = [];
  for (let k = 0; k < n; k++) if (!(s[k]! > soglia) || massimo === 0) base.push(v.map((r) => r[k]!));
  return base;
}
