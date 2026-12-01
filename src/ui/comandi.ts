// Commands shared by the toolbar, the inspector, the menu and the keyboard shortcuts, so the same
// action behaves the same wherever it is started from (SPEC §9.3: every action of the context
// menu is also in the inspector).
import type { Oggetto } from '../fisica/modello/scena';
import { lavagnaAttiva } from '../lavagna/attiva';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { copia, duplica, elimina, incolla, riordina } from '../stato/operazioni';

/** Copies are pasted this many CSS px down-right of the original, so they are visible. */
const SCARTO_PX = 24;

let appunti: Oggetto[] = [];

function scarto() {
  const l = lavagnaAttiva();
  const k = l ? SCARTO_PX / l.camera().scala : 0.2;
  return { x: k, y: -k };
}

const selezione = () => useInterfaccia.getState().selezione;

export function eliminaSelezione(): void {
  const ids = selezione();
  if (ids.length === 0) return;
  useDocumento.getState().modifica((s) => elimina(s, ids));
  useInterfaccia.getState().imposta({ selezione: [], testoInModifica: null });
}

export function duplicaSelezione(): void {
  const ids = selezione();
  if (ids.length === 0) return;
  let nuovi: string[] = [];
  useDocumento.getState().modifica((s) => {
    nuovi = duplica(s, ids, scarto());
  });
  useInterfaccia.getState().seleziona(nuovi);
}

export function copiaSelezione(): void {
  const ids = selezione();
  if (ids.length > 0) appunti = copia(useDocumento.getState().documento.scena, ids);
}

export const haAppunti = (): boolean => appunti.length > 0;

export function incollaAppunti(): void {
  if (appunti.length === 0) return;
  let nuovi: string[] = [];
  useDocumento.getState().modifica((s) => {
    nuovi = incolla(s, appunti, scarto());
  });
  // pasting again goes one step further
  appunti = copia(useDocumento.getState().documento.scena, nuovi);
  useInterfaccia.getState().seleziona(nuovi);
}

export function riordinaSelezione(verso: 'davanti' | 'dietro'): void {
  const ids = selezione();
  if (ids.length > 0) useDocumento.getState().modifica((s) => riordina(s, ids, verso));
}

export function selezionaTutto(): void {
  useInterfaccia.getState().seleziona(useDocumento.getState().documento.scena.oggetti.map((o) => o.id));
}

export function attivaPresentazione(attiva: boolean): void {
  document.documentElement.classList.toggle('presentazione', attiva);
  useInterfaccia.getState().imposta({ presentazione: attiva });
}
