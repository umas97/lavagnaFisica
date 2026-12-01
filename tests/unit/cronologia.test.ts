// Test 37 — undo/redo: a drag is one step; at least 200 steps (SPEC §9.3).
import { describe, expect, it } from 'vitest';
import { scenaVuota, type Scena } from '../../src/fisica/modello/scena';
import {
  annulla,
  annullaGesto,
  concludiGesto,
  cronologiaVuota,
  iniziaGesto,
  LIMITE_PASSI,
  modifica,
  puoAnnullare,
  puoRipetere,
  ripeti,
  type Cronologia,
} from '../../src/stato/cronologia';
import { aggiungiOggetto } from '../../src/stato/nuoviOggetti';

function conBlocco(): { scena: Scena; cronologia: Cronologia } {
  return modifica(scenaVuota(), cronologiaVuota(), (s) => {
    aggiungiOggetto(s, 'blocco', { x: 0, y: 0 }, 1);
  });
}

const posizione = (s: Scena) => {
  const o = s.oggetti[0];
  if (!o || !('posizione' in o)) throw new Error('nessun blocco');
  return o.posizione;
};

describe('test 37 — annulla/ripeti', () => {
  it('annulla e ripete l’inserimento', () => {
    const { scena, cronologia } = conBlocco();
    expect(scena.oggetti).toHaveLength(1);
    const a = annulla(scena, cronologia);
    expect(a.scena.oggetti).toHaveLength(0);
    expect(a.scena.prossimoId).toBe(1);
    expect(puoRipetere(a.cronologia)).toBe(true);
    const r = ripeti(a.scena, a.cronologia);
    expect(r.scena).toEqual(scena);
  });

  it('un trascinamento di 100 movimenti è un passo solo', () => {
    const inizio = conBlocco();
    let { scena } = inizio;
    let cronologia = iniziaGesto(inizio.cronologia);
    for (let i = 1; i <= 100; i++) {
      ({ scena, cronologia } = modifica(scena, cronologia, (s) => {
        const o = s.oggetti[0];
        if (o && 'posizione' in o) o.posizione = { x: i * 0.01, y: 0 };
      }));
    }
    cronologia = concludiGesto(cronologia);
    expect(cronologia.passato).toHaveLength(2);
    expect(posizione(scena)).toEqual({ x: 1, y: 0 });

    const a = annulla(scena, cronologia);
    expect(posizione(a.scena)).toEqual({ x: 0, y: 0 });
    const r = ripeti(a.scena, a.cronologia);
    expect(posizione(r.scena)).toEqual({ x: 1, y: 0 });
  });

  it('un gesto annullato con Esc riporta la scena com’era e non lascia passi', () => {
    const inizio = conBlocco();
    let cronologia = iniziaGesto(inizio.cronologia);
    let { scena } = inizio;
    ({ scena, cronologia } = modifica(scena, cronologia, (s) => {
      const o = s.oggetti[0];
      if (o && 'posizione' in o) o.posizione = { x: 5, y: 5 };
    }));
    const e = annullaGesto(scena, cronologia);
    expect(e.scena).toEqual(inizio.scena);
    expect(e.cronologia.passato).toHaveLength(1);
  });

  it('una modifica dopo l’annulla cancella il futuro', () => {
    const { scena, cronologia } = conBlocco();
    const a = annulla(scena, cronologia);
    const m = modifica(a.scena, a.cronologia, (s) => {
      aggiungiOggetto(s, 'disco', { x: 1, y: 1 }, 1);
    });
    expect(puoRipetere(m.cronologia)).toBe(false);
  });

  it('un cambiamento nullo non crea un passo', () => {
    const { scena, cronologia } = conBlocco();
    const m = modifica(scena, cronologia, () => undefined);
    expect(m.cronologia).toBe(cronologia);
    expect(concludiGesto(iniziaGesto(cronologia)).passato).toHaveLength(1);
  });

  it('almeno 200 passi, annullati tutti fino alla scena vuota', () => {
    expect(LIMITE_PASSI).toBeGreaterThanOrEqual(200);
    let scena = scenaVuota();
    let cronologia = cronologiaVuota();
    for (let i = 0; i < 250; i++) {
      ({ scena, cronologia } = modifica(scena, cronologia, (s) => {
        aggiungiOggetto(s, 'punto', { x: i, y: 0 }, 1);
      }));
    }
    expect(scena.oggetti).toHaveLength(250);
    for (let i = 0; i < 250; i++) ({ scena, cronologia } = annulla(scena, cronologia));
    expect(scena).toEqual(scenaVuota());
    expect(puoAnnullare(cronologia)).toBe(false);
    for (let i = 0; i < 250; i++) ({ scena, cronologia } = ripeti(scena, cronologia));
    expect(scena.oggetti).toHaveLength(250);
  });
});
