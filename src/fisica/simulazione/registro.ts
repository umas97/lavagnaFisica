// The recording of a simulation (SPEC §7.4): one frame per animation frame in a circular buffer,
// so the time slider can go back. A frame is compact (time, position and velocity of what moves,
// dissipated energy and work): the scene of any frame is rebuilt from the scene as built, whose
// topology never changes during a simulation. Also the source of the trail and of the graphs.
import { isCorpo, type Scena } from '../modello/scena';
import type { Vec2 } from '../modello/vettore';
import type { StatoSimulazione } from './stato';

/** 120 s at 60 frames per second (SPEC §7.4: «almeno 120 s a 60 Hz»). */
export const CAPACITA = 7200;

/** Ids of what moves in a scene: free bodies and movable wedges. */
export function mobiliDi(scena: Scena): string[] {
  return scena.oggetti
    .filter((o) => (isCorpo(o) && !o.fisso) || (o.tipo === 'piano_inclinato' && o.cuneo !== null))
    .map((o) => o.id);
}

export class Registro {
  private readonly tempi: Float64Array;
  /** Per frame and per moving object: x, y, vx, vy (a wedge's x, y is its foot, `posizione`). */
  private readonly dati: Float64Array;
  /** Per frame: dissipated energy, work. */
  private readonly bilancio: Float64Array;
  private inizio = 0;
  private conta = 0;
  readonly ids: readonly string[];
  private readonly posto: ReadonlyMap<string, number>;

  constructor(
    readonly iniziale: Scena,
    readonly capacita = CAPACITA,
  ) {
    this.ids = mobiliDi(iniziale);
    this.posto = new Map(this.ids.map((id, i) => [id, i]));
    this.tempi = new Float64Array(capacita);
    this.dati = new Float64Array(capacita * this.ids.length * 4);
    this.bilancio = new Float64Array(capacita * 2);
  }

  get length(): number {
    return this.conta;
  }

  private fisico(i: number): number {
    return (this.inizio + i) % this.capacita;
  }

  tempo(i: number): number {
    return this.tempi[this.fisico(i)]!;
  }

  /** Appends a frame; when full, the oldest one is dropped. */
  aggiungi(s: StatoSimulazione): void {
    if (this.conta === this.capacita) {
      this.inizio = (this.inizio + 1) % this.capacita;
      this.conta--;
    }
    const f = this.fisico(this.conta);
    this.tempi[f] = s.t;
    this.bilancio[2 * f] = s.dissipata;
    this.bilancio[2 * f + 1] = s.lavoro;
    const base = f * this.ids.length * 4;
    for (const o of s.scena.oggetti) {
      const k = this.posto.get(o.id);
      if (k === undefined) continue;
      let p: Vec2;
      let v: Vec2;
      if (o.tipo === 'piano_inclinato') {
        p = o.posizione;
        v = s.velocitaCunei.get(o.id) ?? { x: 0, y: 0 };
      } else if (isCorpo(o)) {
        p = o.posizione;
        v = o.velocita;
      } else continue;
      this.dati.set([p.x, p.y, v.x, v.y], base + 4 * k);
    }
    this.conta++;
  }

  /** Drops every frame after time t (restarting from a past instant truncates the future). */
  tronca(t: number): void {
    while (this.conta > 0 && this.tempo(this.conta - 1) > t) this.conta--;
  }

  svuota(): void {
    this.conta = 0;
    this.inizio = 0;
  }

  /** Index of the last frame at or before t (the first one if t is earlier), or −1 if empty. */
  cerca(t: number): number {
    if (this.conta === 0) return -1;
    let basso = 0;
    let alto = this.conta - 1;
    if (t >= this.tempo(alto)) return alto;
    while (basso < alto) {
      const medio = (basso + alto + 1) >> 1;
      if (this.tempo(medio) <= t) basso = medio;
      else alto = medio - 1;
    }
    return basso;
  }

  /** Index of a moving object in the frames, for `x` and `y` (no allocation: the trail reads many). */
  postoDi(id: string): number | undefined {
    return this.posto.get(id);
  }

  x(i: number, posto: number): number {
    return this.dati[this.fisico(i) * this.ids.length * 4 + 4 * posto]!;
  }

  y(i: number, posto: number): number {
    return this.dati[this.fisico(i) * this.ids.length * 4 + 4 * posto + 1]!;
  }

  /** Position of a moving object (for a wedge its foot) in frame i. */
  posizione(i: number, id: string): Vec2 | null {
    const k = this.posto.get(id);
    if (k === undefined) return null;
    const base = this.fisico(i) * this.ids.length * 4 + 4 * k;
    return { x: this.dati[base]!, y: this.dati[base + 1]! };
  }

  velocita(i: number, id: string): Vec2 | null {
    const k = this.posto.get(id);
    if (k === undefined) return null;
    const base = this.fisico(i) * this.ids.length * 4 + 4 * k;
    return { x: this.dati[base + 2]!, y: this.dati[base + 3]! };
  }

  /** The state of frame i, rebuilt from the scene as built. */
  stato(i: number): StatoSimulazione {
    const f = this.fisico(i);
    const velocitaCunei = new Map<string, Vec2>();
    const oggetti = this.iniziale.oggetti.map((o) => {
      const p = this.posizione(i, o.id);
      const v = this.velocita(i, o.id);
      if (!p || !v) return o;
      if (o.tipo === 'piano_inclinato') {
        velocitaCunei.set(o.id, v);
        return { ...o, posizione: p };
      }
      return isCorpo(o) ? { ...o, posizione: p, velocita: v } : o;
    });
    return {
      t: this.tempi[f]!,
      scena: { ...this.iniziale, oggetti },
      velocitaCunei,
      dissipata: this.bilancio[2 * f]!,
      lavoro: this.bilancio[2 * f + 1]!,
    };
  }
}
