// The §17 scene for the simulation: twenty discs in a box, thrown in different directions, so they
// hit the walls and each other (impacts, contacts, the ground). The heaviest common case.
import type { Oggetto, Scena } from '../../src/fisica/modello/scena';
import { disco } from '../unit/fisica/costruttori';

export function ventiDischi(): Scena {
  const muro = (id: string, a: { x: number; y: number }, b: { x: number; y: number }): Oggetto => ({
    tipo: 'segmento',
    id,
    nome: id,
    materiale: { muStatico: 0, muDinamico: 0, liscia: true },
    a,
    b,
  });
  const oggetti: Oggetto[] = [
    muro('o1', { x: -3, y: 0 }, { x: 3, y: 0 }),
    muro('o2', { x: -3, y: 0 }, { x: -3, y: 4 }),
    muro('o3', { x: 3, y: 4 }, { x: 3, y: 0 }),
  ];
  for (let i = 0; i < 20; i++) {
    const angolo = (i * 2.39996) % (2 * Math.PI);
    const c = disco(
      `o${4 + i}`,
      0.5 + (i % 3) * 0.25,
      { x: -2 + (i % 5), y: 0.6 + Math.floor(i / 5) * 0.8 },
      0.15,
      { x: 2 * Math.cos(angolo), y: 2 * Math.sin(angolo) },
    );
    oggetti.push({ ...c, nome: String.fromCharCode(65 + i) });
  }
  return {
    oggetti,
    parametri: {
      scala: 'laboratorio',
      g: 9.81,
      quotaZeroPotenziale: 0,
      assiPiano: 'giu',
      restituzione: 0.9,
      mezzo: { tipo: 'nessuno', coefficiente: 0 },
    },
    prossimoId: 24,
  };
}
