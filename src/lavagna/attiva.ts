// The board on screen, for the commands of the interface (zoom buttons, «Inquadra tutto», exports).
// There is one board at a time; LavagnaCanvas.tsx sets and clears it.
import type { Lavagna } from './Lavagna';

let attiva: Lavagna | null = null;

export function impostaLavagnaAttiva(l: Lavagna | null): void {
  attiva = l;
}

export function lavagnaAttiva(): Lavagna | null {
  return attiva;
}
