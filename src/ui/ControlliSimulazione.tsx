// Simulation controls in the top bar (SPEC §10.1): start/pause, restart, time slider, playback
// speed. The time is a clock with two decimals in seconds, in mono with tabular figures, so it
// does not jump while it runs.
import { t } from '../i18n';
import { alternaSimulazione, useSimulazione, VELOCITA } from '../stato/simulazione';
import stili from './ControlliSimulazione.module.css';
import comuni from './comuni.module.css';
import { Dialogo } from './Dialogo';
import { Icona } from './Icona';

const NBSP = '\u00a0';

/** «12,35 s»: two decimals, Italian comma. */
export function orologio(secondi: number): string {
  return secondi.toFixed(2).replace('.', ',') + NBSP + 's';
}

const testoVelocita = (v: number) => `×${String(v).replace('.', ',')}`;

export function ControlliSimulazione() {
  const fase = useSimulazione((s) => s.fase);
  const tempo = useSimulazione((s) => s.corrente?.t ?? 0);
  const inizio = useSimulazione((s) => s.inizio);
  const fine = useSimulazione((s) => s.fine);
  const velocita = useSimulazione((s) => s.velocita);
  const sim = useSimulazione.getState();
  const inCorso = fase === 'in_corso';
  const etichetta = inCorso ? t('sim.pausa') : fase === 'in_pausa' ? t('sim.riprendi') : t('sim.avvia');

  return (
    <div className={stili.controlli} data-fase={fase} data-testid="controlli-simulazione">
      <button
        type="button"
        className={`${comuni.pulsante} ${comuni.icona} ${stili.avvia}`}
        aria-label={etichetta}
        title={`${etichetta} (Spazio)`}
        onClick={alternaSimulazione}
      >
        <Icona nome={inCorso ? 'pausa' : 'avvia'} />
      </button>
      <button
        type="button"
        className={`${comuni.pulsante} ${comuni.icona}`}
        aria-label={t('sim.ricomincia')}
        title={`${t('sim.ricomincia')} (R)`}
        disabled={fase === 'ferma'}
        onClick={() => sim.ricomincia()}
      >
        <Icona nome="ricomincia" />
      </button>
      <input
        type="range"
        className={stili.cursore}
        aria-label={t('sim.tempo')}
        aria-valuetext={orologio(tempo)}
        min={inizio}
        max={Math.max(fine, inizio + 1e-3)}
        // any value: the frames are not on a grid, and the end must reach the last one
        step="any"
        value={tempo}
        disabled={fase === 'ferma'}
        onChange={(e) => sim.vaiA(Number(e.target.value))}
      />
      <output className={`${comuni.valore} ${stili.tempo}`} aria-live="off" data-testid="tempo-simulazione">
        {orologio(tempo)}
      </output>
      <select
        className={stili.velocita}
        aria-label={t('sim.velocita')}
        title={t('sim.velocita')}
        value={velocita}
        onChange={(e) => sim.impostaVelocita(Number(e.target.value))}
      >
        {VELOCITA.map((v) => (
          <option key={v} value={v}>
            {testoVelocita(v)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The question asked when the scene is edited during a simulation (SPEC §7.4). */
export function DomandaSimulazione() {
  const domanda = useSimulazione((s) => s.domanda);
  const tempo = useSimulazione((s) => s.corrente?.t ?? 0);
  const rispondi = useSimulazione.getState().rispondi;
  return (
    <Dialogo
      aperto={domanda}
      titolo={t('sim.domandaTitolo')}
      chiudi={t('sim.continua')}
      onChiudi={() => rispondi('annulla')}
    >
      <p>{t('sim.domanda', { t: orologio(tempo) })}</p>
      <div className={stili.scelte}>
        <button
          type="button"
          className={`${comuni.pulsante} ${comuni.primario}`}
          onClick={() => rispondi('qui')}
        >
          {t('sim.daQui')}
        </button>
        <button type="button" className={comuni.pulsante} onClick={() => rispondi('inizio')}>
          {t('sim.dallInizio')}
        </button>
      </div>
    </Dialogo>
  );
}
