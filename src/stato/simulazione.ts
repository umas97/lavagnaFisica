// The running simulation (SPEC §7.4, §10.1): start, pause, restart, time slider, playback speed.
// It is interface state, never saved: the document keeps the scene as built, and «Ricomincia»
// always goes back to it. While a simulation is on screen the scene cannot be edited: an edit
// pauses it and asks whether to start again from here (the scene takes the current positions and
// velocities, one undoable step) or from the beginning.
import { create } from 'zustand';
import type { Scena } from '../fisica/modello/scena';
import { avanza, DT_LABORATORIO, valuta, type Valutazione } from '../fisica/simulazione/passo';
import { Registro } from '../fisica/simulazione/registro';
import { statoIniziale, type StatoSimulazione } from '../fisica/simulazione/stato';
import { impostaGuardiano, useDocumento } from './documento';

export type Fase = 'ferma' | 'in_corso' | 'in_pausa';

/** Playback speeds offered at the laboratory scale (SPEC §7.4). */
export const VELOCITA = [0.1, 0.25, 0.5, 1, 2, 4] as const;

/** Time the engine may take per animation frame, ms: past it the simulation slows down. */
const BUDGET_MS = 10;
/** A pause longer than this (a hidden tab) does not make the simulation jump ahead, s. */
const SALTO_MASSIMO = 0.1;

export interface StatoSimulazioneUi {
  readonly fase: Fase;
  /** The state on screen, or null when stopped (the board shows the scene as built). */
  readonly corrente: StatoSimulazione | null;
  /** Bumped on every new frame (the board and the panels redraw). */
  readonly fotogramma: number;
  readonly velocita: number;
  /** First and last recorded instants, for the time slider. */
  readonly inizio: number;
  readonly fine: number;
  /** An edit was refused while simulating: the question is on screen. */
  readonly domanda: boolean;

  avvia(): void;
  pausa(): void;
  ricomincia(): void;
  vaiA(t: number): void;
  impostaVelocita(v: number): void;
  /** Answer to the question: start again from here, from the beginning, or keep watching. */
  rispondi(scelta: 'qui' | 'inizio' | 'annulla'): void;
}

/** Not reactive: the recording, and the evaluation of the current state (reused by the next step). */
let registro: Registro | null = null;
let valutazione: Valutazione | null = null;
let richiesta = 0;
let ultimoMs = 0;

export function registroAttivo(): Registro | null {
  return registro;
}

export const useSimulazione = create<StatoSimulazioneUi>()((set, get) => {
  const pubblica = (corrente: StatoSimulazione) => {
    const r = registro!;
    set({
      corrente,
      fotogramma: get().fotogramma + 1,
      inizio: r.length > 0 ? r.tempo(0) : 0,
      fine: r.length > 0 ? r.tempo(r.length - 1) : 0,
    });
  };

  const ciclo = (ora: number) => {
    richiesta = 0;
    const { fase, corrente, velocita } = get();
    if (fase !== 'in_corso' || !corrente || !registro) return;
    const reale = Math.min((ora - ultimoMs) / 1000, SALTO_MASSIMO);
    ultimoMs = ora;
    const obiettivo = Math.round((corrente.t + reale * velocita) / DT_LABORATORIO);
    let stato = corrente;
    let v = valutazione ?? valuta(stato);
    const t0 = performance.now();
    for (let passo = Math.round(stato.t / DT_LABORATORIO); passo < obiettivo; passo++) {
      const r = avanza(stato, 1, DT_LABORATORIO, v);
      stato = r.stato;
      v = r.fine;
      if (performance.now() - t0 > BUDGET_MS) break;
    }
    valutazione = v;
    registro.aggiungi(stato);
    pubblica(stato);
    // a state the solver cannot trust stops the simulation (the warning says why)
    if (!v.esito.ok) {
      set({ fase: 'in_pausa' });
      return;
    }
    richiesta = requestAnimationFrame(ciclo);
  };

  const parti = () => {
    ultimoMs = performance.now();
    cancelAnimationFrame(richiesta);
    richiesta = requestAnimationFrame(ciclo);
  };

  const ferma = () => {
    cancelAnimationFrame(richiesta);
    richiesta = 0;
    registro = null;
    valutazione = null;
    set({ fase: 'ferma', corrente: null, inizio: 0, fine: 0, domanda: false });
  };

  return {
    fase: 'ferma',
    corrente: null,
    fotogramma: 0,
    velocita: 1,
    inizio: 0,
    fine: 0,
    domanda: false,

    avvia() {
      const { fase, corrente } = get();
      if (fase === 'in_corso') return;
      if (fase === 'ferma' || !corrente || !registro) {
        const scena: Scena = useDocumento.getState().documento.scena;
        registro = new Registro(scena);
        const s = statoIniziale(scena);
        valutazione = null;
        registro.aggiungi(s);
        pubblica(s);
      } else {
        // restarting from a past instant truncates the future
        registro.tronca(corrente.t);
        pubblica(corrente);
      }
      set({ fase: 'in_corso' });
      parti();
    },
    pausa() {
      if (get().fase !== 'in_corso') return;
      cancelAnimationFrame(richiesta);
      richiesta = 0;
      set({ fase: 'in_pausa' });
    },
    ricomincia: ferma,
    vaiA(t) {
      if (!registro || registro.length === 0) return;
      cancelAnimationFrame(richiesta);
      richiesta = 0;
      // the slider gives the time back rounded (0.5670000000000001 comes back as 0.567): a hair of
      // tolerance, far below a step, so its end is the last frame
      const s = registro.stato(registro.cerca(t + 1e-9));
      valutazione = null;
      set({ fase: 'in_pausa', corrente: s, fotogramma: get().fotogramma + 1 });
    },
    impostaVelocita(v) {
      set({ velocita: v });
    },
    rispondi(scelta) {
      const corrente = get().corrente;
      if (scelta === 'annulla') {
        set({ domanda: false });
        return;
      }
      ferma();
      if (scelta === 'qui' && corrente) {
        // one undoable step: bodies (and wedges) where they are now, with their velocities;
        // ropes keep their length even if slack now
        useDocumento.getState().modifica(
          (bozza) => {
            bozza.oggetti = corrente.scena.oggetti;
          },
          { trasporta: false, tendi: false },
        );
      }
    },
  };
});

// an edit while a simulation is on screen is refused: pause and ask (SPEC §7.4)
impostaGuardiano(() => {
  const sim = useSimulazione.getState();
  if (sim.fase === 'ferma') return true;
  sim.pausa();
  if (!sim.domanda) useSimulazione.setState({ domanda: true });
  return false;
});

// another board opened (or the same one reloaded from a file): the simulation of the old one ends
useDocumento.subscribe((stato, prima) => {
  if (stato.id !== prima.id || (stato.revisione === 0 && stato.documento !== prima.documento)) {
    if (useSimulazione.getState().fase !== 'ferma') useSimulazione.getState().ricomincia();
  }
});

/** The scene on screen: the simulated one while a simulation is shown, else the one being built. */
export function scenaVisibile(): Scena {
  return useSimulazione.getState().corrente?.scena ?? useDocumento.getState().documento.scena;
}

/** Space and the play button: start (or resume) a stopped or paused simulation, pause a running one. */
export function alternaSimulazione(): void {
  const sim = useSimulazione.getState();
  if (sim.fase === 'in_corso') sim.pausa();
  else sim.avvia();
}
