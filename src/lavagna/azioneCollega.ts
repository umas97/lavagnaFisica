// Drawing a link (SPEC §9.2 «collegamento»): press on a body (or on a free point, which stays fixed
// in the world), drag to the other end and let go. A rope passes over the pulleys the drag goes
// near, in order, wrapping each one on the side the path turns.
import { indice, puntoAggancio } from '../fisica/geometria/agganci';
import { percorsoFune } from '../fisica/geometria/fune';
import type { Aggancio, Passaggio } from '../fisica/modello/collegamenti';
import { isCorpo } from '../fisica/modello/scena';
import type { Vec2 } from '../fisica/modello/vettore';
import { useDocumento } from '../stato/documento';
import { useInterfaccia } from '../stato/interfaccia';
import { aggiungiLegame, giraAntiorario, type TipoLegame } from '../stato/nuoviCollegamenti';
import type { Azione, Contesto, PuntoEvento } from './azioni';
import { schermoAMondo } from './camera';
import { oggettoSotto } from './gesti';
import { agganciaA, griglia } from './griglia';

/** A pulley is picked up by the rope when the drag passes this close to its rim, CSS px. */
const PRESA_CARRUCOLA_PX = 16;

function aggancioIn(ctx: Contesto, e: PuntoEvento): Aggancio {
  const oggetti = useDocumento.getState().documento.scena.oggetti;
  const sotto = oggettoSotto(oggetti, ctx, e.s);
  // Phase 2: links hang on the centre of mass (bodies translate only)
  if (sotto && isCorpo(sotto)) return { corpo: sotto.id, punto: { x: 0, y: 0 } };
  const camera = ctx.camera();
  let q = schermoAMondo(camera, e.s);
  if (useInterfaccia.getState().agganciaGriglia && !e.alt) {
    const { passo } = griglia(camera.scala);
    q = { x: agganciaA(q.x, passo), y: agganciaA(q.y, passo) };
  }
  return { corpo: null, punto: q };
}

export function azioneCollega(ctx: Contesto, inizio: PuntoEvento, tipo: TipoLegame): Azione {
  const doc = useDocumento.getState();
  const a = aggancioIn(ctx, inizio);
  const ix = indice(doc.documento.scena.oggetti);
  const da = puntoAggancio(ix, a) ?? schermoAMondo(ctx.camera(), inizio.s);
  const carrucole: string[] = [];
  ctx.legame = { da, a: da };
  ctx.richiediDisegno();
  const chiudi = () => {
    ctx.legame = null;
    ctx.richiediDisegno();
  };
  return {
    muovi(e) {
      const camera = ctx.camera();
      const q = schermoAMondo(camera, e.s);
      ctx.legame = { da, a: q };
      if (tipo === 'fune') {
        for (const [id, c] of ix.carrucole) {
          if (carrucole.includes(id)) continue;
          const centro = puntoAggancio(ix, c.centro);
          if (!centro) continue;
          const d = Math.hypot(q.x - centro.x, q.y - centro.y) - c.raggio;
          if (d * camera.scala <= PRESA_CARRUCOLA_PX) carrucole.push(id);
        }
      }
      ctx.richiediDisegno();
    },
    fine(e) {
      chiudi();
      const b = aggancioIn(ctx, e);
      const pb = puntoAggancio(ix, b);
      if (!pb) return;
      const stessoCorpo = a.corpo !== null && a.corpo === b.corpo;
      if (stessoCorpo || Math.hypot(pb.x - da.x, pb.y - da.y) * ctx.camera().scala < 8) return;
      // each pulley is wrapped on the side the path turns: left turn = counter-clockwise
      const nodi: Vec2[] = [
        da,
        ...carrucole.map((id) => puntoAggancio(ix, ix.carrucole.get(id)!.centro)!),
        pb,
      ];
      const percorso: Passaggio[] = carrucole.map((id, i) => ({
        carrucola: id,
        antiorario: giraAntiorario(nodi[i]!, nodi[i + 1]!, nodi[i + 2]!),
      }));
      const lunghezza =
        tipo === 'fune'
          ? (percorsoFune({ tipo: 'fune', id: '', nome: '', a, b, percorso, lunghezza: 1 }, ix)?.lunghezza ??
            0)
          : Math.hypot(pb.x - da.x, pb.y - da.y);
      let id = '';
      useDocumento.getState().modifica((s) => {
        id = aggiungiLegame(s, tipo, a, b, lunghezza, percorso);
      });
      useInterfaccia.getState().imposta({ selezione: [id], strumento: 'selezione' });
    },
    annulla: chiudi,
  };
}
