// What a pointer does between down and up (SPEC §9.2–9.4): move, rotate, rectangle selection,
// pan, pen stroke, pinch. Each action is a small object driven by ./gesti.ts; changes to the
// scene go through the store inside a history gesture, so a whole drag is one undo step.
import type { Collegamento } from '../fisica/modello/collegamenti';
import type { Corpo } from '../fisica/modello/corpi';
import { isCorpo, type Oggetto } from '../fisica/modello/scena';
import { agganciaCorpo, SOGLIA_AGGANCIO_PX } from './aggancioSuperfici';
import type { Vec2 } from '../fisica/modello/vettore';
import { useDocumento } from '../stato/documento';
import { scenaVisibile } from '../stato/simulazione';
import { useInterfaccia } from '../stato/interfaccia';
import { nuovoId } from '../stato/nuoviOggetti';
import { sposta } from '../stato/operazioni';
import { schermoAMondo, trascina, zoomIntorno, type Camera } from './camera';
import { dentroRiquadro, eRuotabile, puntoDiRiferimento } from './forme';
import { agganciaA, griglia } from './griglia';
import { spostaManiglia, type ChiaveManiglia } from './maniglie';

export interface PuntoEvento {
  /** Screen point, CSS px relative to the canvas. */
  readonly s: Vec2;
  readonly shift: boolean;
  readonly alt: boolean;
}

export interface Contesto {
  camera(): Camera;
  impostaCamera(c: Camera): void;
  richiediDisegno(): void;
  rettangolo: { a: Vec2; b: Vec2 } | null;
  tratto: { punti: Vec2[]; spessore: number; colore: string } | null;
  /** Id of the surface a dragged body is snapping onto (drawn as a guide), or null. */
  guida: string | null;
  /** Link being drawn: what letting go would create, and the ends the magnet holds (world). */
  legame: { collegamento: Collegamento; calamite: Vec2[] } | null;
  colorePenna(): string;
}

export interface Azione {
  muovi(e: PuntoEvento): void;
  fine(e: PuntoEvento): void;
  /** Cancelled (Esc, a second finger): whatever was changed goes back. */
  annulla(): void;
}

/** Bodies resting on what is being dragged follow it (decision 45); Alt leaves them behind. */
const porta = (e: PuntoEvento): boolean => useInterfaccia.getState().agganciaSuperfici && !e.alt;

/** Below this movement (CSS px) a press is a tap, not a drag. */
export const SOGLIA_TRASCINAMENTO = 4;

export function azionePan(ctx: Contesto, inizio: PuntoEvento): Azione {
  let ultimo = inizio.s;
  return {
    muovi(e) {
      ctx.impostaCamera(trascina(ctx.camera(), e.s.x - ultimo.x, e.s.y - ultimo.y));
      ultimo = e.s;
    },
    fine() {},
    annulla() {},
  };
}

/** Two fingers: pan and zoom together (SPEC §9.4). */
export function azionePinch(ctx: Contesto, a: Vec2, b: Vec2) {
  let pa = a;
  let pb = b;
  return {
    aggiorna(na: Vec2, nb: Vec2) {
      const prima = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      const dopo = { x: (na.x + nb.x) / 2, y: (na.y + nb.y) / 2 };
      const d0 = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const d1 = Math.hypot(nb.x - na.x, nb.y - na.y);
      let c = trascina(ctx.camera(), dopo.x - prima.x, dopo.y - prima.y);
      if (d0 > 1 && d1 > 1) c = zoomIntorno(c, dopo, d1 / d0);
      ctx.impostaCamera(c);
      pa = na;
      pb = nb;
    },
  };
}

/** Moves the selection; with snapping on (and Alt not held) the reference point snaps to the grid. */
export function azioneSposta(
  ctx: Contesto,
  inizio: PuntoEvento,
  ids: readonly string[],
  primo: Oggetto,
): Azione {
  const doc = useDocumento.getState();
  const partenza = schermoAMondo(ctx.camera(), inizio.s);
  const riferimento = puntoDiRiferimento(primo, doc.documento.scena.oggetti);
  let applicato: Vec2 = { x: 0, y: 0 };
  let avviato = false;
  const corpoSolo = ids.length === 1 && isCorpo(primo) ? primo : null;
  return {
    muovi(e) {
      if (!avviato) {
        if (Math.hypot(e.s.x - inizio.s.x, e.s.y - inizio.s.y) < SOGLIA_TRASCINAMENTO) return;
        avviato = true;
        doc.iniziaGesto();
      }
      const camera = ctx.camera();
      const qui = schermoAMondo(camera, e.s);
      let d = { x: qui.x - partenza.x, y: qui.y - partenza.y };
      if (useInterfaccia.getState().agganciaGriglia && !e.alt) {
        const { passo } = griglia(camera.scala);
        d = {
          x: agganciaA(riferimento.x + d.x, passo) - riferimento.x,
          y: agganciaA(riferimento.y + d.y, passo) - riferimento.y,
        };
      }
      // a single body rests on the surface it is let go near (SPEC §9.3)
      if (corpoSolo && useInterfaccia.getState().agganciaSuperfici && !e.alt) {
        const proposto = {
          ...corpoSolo,
          posizione: { x: corpoSolo.posizione.x + d.x, y: corpoSolo.posizione.y + d.y },
        };
        const oggetti = useDocumento.getState().documento.scena.oggetti;
        const a = agganciaCorpo(
          proposto,
          oggetti,
          SOGLIA_AGGANCIO_PX / camera.scala,
          new Set([corpoSolo.id]),
        );
        ctx.guida = a?.su ?? null;
        const posizione = a?.posizione ?? proposto.posizione;
        const angolo = a?.angolo ?? corpoSolo.angolo;
        applicato = { x: posizione.x - corpoSolo.posizione.x, y: posizione.y - corpoSolo.posizione.y };
        useDocumento.getState().modifica(
          (s) => {
            const o = s.oggetti.find((x) => x.id === corpoSolo.id);
            if (o && isCorpo(o as Oggetto)) {
              (o as Corpo).posizione = posizione;
              (o as Corpo).angolo = angolo;
            }
          },
          { trasporta: true },
        );
        return;
      }
      const passo = { x: d.x - applicato.x, y: d.y - applicato.y };
      applicato = d;
      useDocumento.getState().modifica((s) => sposta(s, ids, passo), { trasporta: porta(e) });
    },
    fine() {
      ctx.guida = null;
      if (avviato) useDocumento.getState().concludiGesto();
    },
    annulla() {
      ctx.guida = null;
      if (avviato) useDocumento.getState().annullaGesto();
    },
  };
}

/** Shape handle (SPEC §9.3): the handle follows the pointer, on the grid when snapping is on. */
export function azioneManiglia(ctx: Contesto, id: string, chiave: ChiaveManiglia): Azione {
  useDocumento.getState().iniziaGesto();
  return {
    muovi(e) {
      const camera = ctx.camera();
      let q = schermoAMondo(camera, e.s);
      if (useInterfaccia.getState().agganciaGriglia && !e.alt) {
        const { passo } = griglia(camera.scala);
        q = { x: agganciaA(q.x, passo), y: agganciaA(q.y, passo) };
      }
      // nothing shrinks below 4 px at the current zoom
      const minimo = 4 / camera.scala;
      useDocumento.getState().modifica(
        (s) => {
          const o = s.oggetti.find((x) => x.id === id);
          if (o) spostaManiglia(o, chiave, q, minimo);
        },
        { trasporta: porta(e) },
      );
    },
    fine() {
      useDocumento.getState().concludiGesto();
    },
    annulla() {
      useDocumento.getState().annullaGesto();
    },
  };
}

/** Rotation handle: the angle follows the pointer; 5° steps with snapping, 15° with Shift. */
export function azioneRuota(ctx: Contesto, id: string): Azione {
  const doc = useDocumento.getState();
  doc.iniziaGesto();
  return {
    muovi(e) {
      const o = useDocumento.getState().documento.scena.oggetti.find((x) => x.id === id);
      if (!o || !eRuotabile(o)) return;
      const q = schermoAMondo(ctx.camera(), e.s);
      let angolo = Math.atan2(q.y - o.posizione.y, q.x - o.posizione.x) - Math.PI / 2;
      const scatto = e.alt ? 0 : e.shift ? 15 : useInterfaccia.getState().agganciaGriglia ? 5 : 0;
      if (scatto > 0) {
        const r = (scatto * Math.PI) / 180;
        angolo = Math.round(angolo / r) * r;
      }
      // keep the angle in (−180°, 180°]
      angolo = Math.atan2(Math.sin(angolo), Math.cos(angolo));
      useDocumento.getState().modifica(
        (s) => {
          const b = s.oggetti.find((x) => x.id === id);
          if (b && eRuotabile(b as Oggetto)) (b as { angolo: number }).angolo = angolo;
        },
        { trasporta: porta(e) },
      );
    },
    fine() {
      useDocumento.getState().concludiGesto();
    },
    annulla() {
      useDocumento.getState().annullaGesto();
    },
  };
}

/** Rectangle selection: objects entirely inside are selected (added to it with Shift). */
export function azioneRettangolo(ctx: Contesto, inizio: PuntoEvento): Azione {
  const giaSelezionati = inizio.shift ? useInterfaccia.getState().selezione : [];
  const chiudi = () => {
    ctx.rettangolo = null;
    ctx.richiediDisegno();
  };
  return {
    muovi(e) {
      const a = { x: Math.min(inizio.s.x, e.s.x), y: Math.min(inizio.s.y, e.s.y) };
      const b = { x: Math.max(inizio.s.x, e.s.x), y: Math.max(inizio.s.y, e.s.y) };
      ctx.rettangolo = { a, b };
      const camera = ctx.camera();
      const r = {
        min: schermoAMondo(camera, { x: a.x, y: b.y }),
        max: schermoAMondo(camera, { x: b.x, y: a.y }),
      };
      const dentro = scenaVisibile()
        .oggetti.filter((o, _i, tutti) => dentroRiquadro(o, r, camera.scala, tutti))
        .map((o) => o.id);
      useInterfaccia.getState().seleziona([...new Set([...giaSelezionati, ...dentro])]);
      ctx.richiediDisegno();
    },
    fine: chiudi,
    annulla: chiudi,
  };
}

/** Free-hand pen (SPEC §6.6): the stroke is previewed and added to the scene when lifted. */
export function azionePenna(ctx: Contesto, inizio: PuntoEvento): Azione {
  const spessore = 3;
  const primo = schermoAMondo(ctx.camera(), inizio.s);
  ctx.tratto = { punti: [primo], spessore, colore: ctx.colorePenna() };
  let ultimo = inizio.s;
  ctx.richiediDisegno();
  return {
    muovi(e) {
      if (!ctx.tratto || Math.hypot(e.s.x - ultimo.x, e.s.y - ultimo.y) < 2) return;
      ultimo = e.s;
      ctx.tratto.punti.push(schermoAMondo(ctx.camera(), e.s));
      ctx.richiediDisegno();
    },
    fine() {
      const tratto = ctx.tratto;
      ctx.tratto = null;
      if (!tratto) return;
      // a tap leaves a dot: a second point half a pixel away gives the round caps something to draw
      const [p0] = tratto.punti;
      const punti =
        tratto.punti.length === 1 && p0
          ? [p0, { x: p0.x + 0.5 / ctx.camera().scala, y: p0.y }]
          : tratto.punti;
      const colore = useInterfaccia.getState().colorePenna;
      useDocumento.getState().modifica((s) => {
        s.oggetti.push({ tipo: 'tratto', id: nuovoId(s), punti, spessore, colore });
      });
    },
    annulla() {
      ctx.tratto = null;
      ctx.richiediDisegno();
    },
  };
}
