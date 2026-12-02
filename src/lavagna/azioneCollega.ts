// Drawing a link (SPEC §9.2 «collegamento»): press on an object (or on a free point, which stays
// fixed in the world), drag to the other end and let go. Both ends are pulled by the magnet
// (./calamita.ts) onto the bodies and surfaces they come near, and the preview is the link as it
// will be once let go: a rope passes over the pulleys the drag goes near, in order, wrapping each
// one on the side the path turns.
import { indice, puntoAggancio, type Indice } from '../fisica/geometria/agganci';
import { percorsoFune } from '../fisica/geometria/fune';
import type { Aggancio, Collegamento, Passaggio } from '../fisica/modello/collegamenti';
import type { Oggetto } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { aggiungiLegame, giraAntiorario, K_DEFAULT, type TipoLegame } from '../stato/nuoviCollegamenti';
import type { Azione, Contesto, PuntoEvento } from './azioni';
import { schermoAMondo } from './camera';
import { calamita } from './calamita';
import { agganciaA, griglia } from './griglia';

/** A pulley is picked up by the rope when the drag passes this close to its rim, CSS px. */
const PRESA_CARRUCOLA_PX = 16;

interface Estremo {
  readonly aggancio: Aggancio;
  readonly punto: Vec2;
  /** The object the magnet pulled it onto, or null for a free point. */
  readonly su: string | null;
}

/**
 * Where an end goes: onto the body or surface within reach of the magnet, else a free point (on
 * the grid when snapping is on). Alt turns both off.
 */
export function estremoIn(ctx: Contesto, e: PuntoEvento, oggetti: readonly Oggetto[]): Estremo {
  const camera = ctx.camera();
  let q = schermoAMondo(camera, e.s);
  if (!e.alt) {
    const c = calamita(oggetti, q, camera.scala);
    if (c) return c;
    if (useInterfaccia.getState().agganciaGriglia) {
      const { passo } = griglia(camera.scala);
      q = { x: agganciaA(q.x, passo), y: agganciaA(q.y, passo) };
    }
  }
  return { aggancio: { corpo: null, punto: q }, punto: q, su: null };
}

/** Each pulley wrapped on the side the path turns: left turn = counter-clockwise. */
function percorsoPer(ix: Indice, da: Vec2, carrucole: readonly string[], a: Vec2): Passaggio[] {
  const nodi: Vec2[] = [da, ...carrucole.map((id) => puntoAggancio(ix, ix.carrucole.get(id)!.centro)!), a];
  return carrucole.map((id, i) => ({
    carrucola: id,
    antiorario: giraAntiorario(nodi[i]!, nodi[i + 1]!, nodi[i + 2]!),
  }));
}

/** The link that letting go now would create (the length is the current one: taut, at rest). */
function legameTra(
  tipo: TipoLegame,
  ix: Indice,
  a: Estremo,
  b: Estremo,
  carrucole: readonly string[],
): Collegamento & { tipo: TipoLegame } {
  const diritta = Math.hypot(b.punto.x - a.punto.x, b.punto.y - a.punto.y);
  if (tipo === 'fune') {
    const percorso = percorsoPer(ix, a.punto, carrucole, b.punto);
    const fune = { tipo, id: '', nome: '', a: a.aggancio, b: b.aggancio, percorso, lunghezza: 1 };
    return { ...fune, lunghezza: percorsoFune(fune, ix)?.lunghezza ?? diritta };
  }
  if (tipo === 'molla')
    return { tipo, id: '', nome: '', a: a.aggancio, b: b.aggancio, k: K_DEFAULT, lunghezzaRiposo: diritta };
  return { tipo, id: '', nome: '', a: a.aggancio, b: b.aggancio, lunghezza: diritta };
}

export function azioneCollega(ctx: Contesto, inizio: PuntoEvento, tipo: TipoLegame): Azione {
  const oggetti = useDocumento.getState().documento.scena.oggetti;
  const ix = indice(oggetti);
  const a = estremoIn(ctx, inizio, oggetti);
  const carrucole: string[] = [];
  let b = a;
  const anteprima = () => {
    ctx.legame = {
      collegamento: legameTra(tipo, ix, a, b, carrucole),
      calamite: [a, b].filter((x) => x.su !== null).map((x) => x.punto),
    };
    ctx.guida = b.su ?? a.su;
    ctx.richiediDisegno();
  };
  anteprima();
  const chiudi = () => {
    ctx.legame = null;
    ctx.guida = null;
    ctx.richiediDisegno();
  };
  return {
    muovi(e) {
      const camera = ctx.camera();
      const q = schermoAMondo(camera, e.s);
      if (tipo === 'fune') {
        for (const [id, c] of ix.carrucole) {
          if (carrucole.includes(id)) continue;
          const centro = puntoAggancio(ix, c.centro);
          if (!centro) continue;
          const d = Math.hypot(q.x - centro.x, q.y - centro.y) - c.raggio;
          if (d * camera.scala <= PRESA_CARRUCOLA_PX) carrucole.push(id);
        }
      }
      b = estremoIn(ctx, e, oggetti);
      anteprima();
    },
    fine(e) {
      chiudi();
      b = estremoIn(ctx, e, oggetti);
      // a link from a body to itself means nothing (a surface may hold both ends of a rope that
      // goes round a mobile pulley)
      const stessoCorpo =
        a.aggancio.corpo !== null && a.aggancio.corpo === b.aggancio.corpo && ix.corpi.has(a.aggancio.corpo);
      const corto = Math.hypot(b.punto.x - a.punto.x, b.punto.y - a.punto.y) * ctx.camera().scala < 8;
      if (stessoCorpo || (corto && carrucole.length === 0)) return;
      const l = legameTra(tipo, ix, a, b, carrucole);
      const lunghezza =
        l.tipo === 'fune' || l.tipo === 'asta_rigida'
          ? l.lunghezza
          : l.tipo === 'molla'
            ? l.lunghezzaRiposo
            : 0;
      const percorso = l.tipo === 'fune' ? l.percorso : [];
      let id = '';
      useDocumento.getState().modifica((s) => {
        id = aggiungiLegame(s, tipo, a.aggancio, b.aggancio, lunghezza, percorso);
      });
      useInterfaccia.getState().imposta({ selezione: [id], strumento: 'selezione' });
    },
    annulla: chiudi,
  };
}
