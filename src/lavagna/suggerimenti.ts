// Short hints shown when a gesture cannot do what was asked (a force tapped on empty board).
// The board raises them; the interface (src/ui/avvisi.ts) shows them.
type Ascoltatore = (chiave: 'forza') => void;
let ascoltatore: Ascoltatore | null = null;

export function ascoltaSuggerimenti(a: Ascoltatore | null): void {
  ascoltatore = a;
}

export function mostraSuggerimento(chiave: 'forza'): void {
  ascoltatore?.(chiave);
}
