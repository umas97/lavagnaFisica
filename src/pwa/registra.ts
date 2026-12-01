// Service worker registration and update flow (SPEC §2.3, §13.1).
// The page never reloads by itself: when a new version is waiting, the banner offers it, and
// before applying it every "before update" hook runs (Phase 1 registers the board save there).
import { registerSW } from 'virtual:pwa-register';

export interface StatoPwa {
  /** A new version is installed and waiting. */
  readonly aggiornamentoPronto: boolean;
  /** The app has just been precached: from now on it works offline. */
  readonly prontaOffline: boolean;
}

let stato: StatoPwa = { aggiornamentoPronto: false, prontaOffline: false };
const ascoltatori = new Set<() => void>();
const primaDiAggiornare = new Set<() => Promise<void> | void>();
let applicaAggiornamento: ((reload?: boolean) => Promise<void>) | undefined;

function imposta(parziale: Partial<StatoPwa>): void {
  stato = { ...stato, ...parziale };
  for (const ascolta of ascoltatori) ascolta();
}

export function leggiStatoPwa(): StatoPwa {
  return stato;
}

export function ascoltaStatoPwa(ascolta: () => void): () => void {
  ascoltatori.add(ascolta);
  return () => ascoltatori.delete(ascolta);
}

/** Registers work that must finish before the page reloads for an update (for example a save). */
export function registraPrimaDiAggiornare(azione: () => Promise<void> | void): () => void {
  primaDiAggiornare.add(azione);
  return () => primaDiAggiornare.delete(azione);
}

export async function aggiorna(): Promise<void> {
  for (const azione of primaDiAggiornare) await azione();
  await applicaAggiornamento?.(true);
}

export function nascondiAggiornamento(): void {
  imposta({ aggiornamentoPronto: false });
}

export function nascondiProntaOffline(): void {
  imposta({ prontaOffline: false });
}

export function registraServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  applicaAggiornamento = registerSW({
    onNeedRefresh: () => imposta({ aggiornamentoPronto: true }),
    onOfflineReady: () => imposta({ prontaOffline: true }),
    onRegisterError: (errore: unknown) => console.warn('Service worker non registrato', errore),
  });
}
