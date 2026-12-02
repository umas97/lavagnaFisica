// Symbols of the forces (SPEC §8.2): P, N, T, f_s, f_d, F_el, F. Subscripts tell bodies apart only
// when there is more than one (N_AB for the contact between A and B, T₁ and T₂ for two ropes).
import { isCorpo, type Oggetto, type Scena } from '../fisica/modello/scena';
import type { ForzaCalcolata, Soluzione, TipoForza } from '../fisica/soluzione';

export interface Etichetta {
  readonly simbolo: string;
  /** Subscript, possibly empty. */
  readonly pedice: string;
}

const SIMBOLI: Record<TipoForza, Etichetta> = {
  peso: { simbolo: 'P', pedice: '' },
  normale: { simbolo: 'N', pedice: '' },
  tensione: { simbolo: 'T', pedice: '' },
  attrito_statico: { simbolo: 'f', pedice: 's' },
  attrito_dinamico: { simbolo: 'f', pedice: 'd' },
  elastica: { simbolo: 'F', pedice: 'el' },
  applicata: { simbolo: 'F', pedice: '' },
  reazione: { simbolo: 'R', pedice: '' },
  resistenza: { simbolo: 'F', pedice: 'r' },
};

const unisci = (...parti: string[]) => parti.filter(Boolean).join(',');

const cache = new WeakMap<Soluzione, { scena: Scena; etichette: Etichetta[] }>();

/** One label per force of the solution, in the same order (cached: the board asks every frame). */
export function etichette(scena: Scena, soluzione: Soluzione): Etichetta[] {
  const c = cache.get(soluzione);
  if (c && c.scena === scena) return c.etichette;
  const e = calcolaEtichette(scena, soluzione);
  cache.set(soluzione, { scena, etichette: e });
  return e;
}

function calcolaEtichette(scena: Scena, soluzione: Soluzione): Etichetta[] {
  const perId = new Map<string, Oggetto>(scena.oggetti.map((o) => [o.id, o]));
  // a subscript is short: «Piano 1» becomes «Piano1»; a movable wedge uses its letter
  const nome = (id: string | null) => {
    const o = id ? perId.get(id) : undefined;
    if (o?.tipo === 'piano_inclinato' && o.cuneo) return o.cuneo.lettera;
    return o && 'nome' in o ? o.nome.replace(/\s+/g, '') : '';
  };
  // what moves: bodies and movable wedges
  const eMobile = (o: Oggetto | undefined) =>
    !!o && (isCorpo(o) || (o.tipo === 'piano_inclinato' && o.cuneo !== null));
  const piuCorpi = scena.oggetti.filter(eMobile).length > 1;
  const funi = scena.oggetti.filter((o) => o.tipo === 'fune' || o.tipo === 'asta_rigida').map((o) => o.id);
  const molle = scena.oggetti.filter((o) => o.tipo === 'molla').map((o) => o.id);

  // forces of the same kind on the same body from different surfaces get a number
  const conteggio = new Map<string, string[]>();
  for (const f of soluzione.forze) {
    if (f.tipo !== 'normale' && f.tipo !== 'attrito_statico' && f.tipo !== 'attrito_dinamico') continue;
    if (f.origine && eMobile(perId.get(f.origine))) continue;
    const k = `${f.tipo}|${f.corpo}`;
    const l = conteggio.get(k) ?? [];
    if (!l.includes(f.origine ?? '')) l.push(f.origine ?? '');
    conteggio.set(k, l);
  }

  return soluzione.forze.map((f: ForzaCalcolata): Etichetta => {
    const base = SIMBOLI[f.tipo];
    const corpo = piuCorpi ? nome(f.corpo) : '';
    switch (f.tipo) {
      case 'peso':
        return { simbolo: 'P', pedice: corpo };
      case 'tensione': {
        const i = funi.indexOf(f.origine ?? '');
        return { simbolo: 'T', pedice: funi.length > 1 ? String(i + 1) : '' };
      }
      case 'elastica': {
        const i = molle.indexOf(f.origine ?? '');
        return { simbolo: 'F', pedice: unisci('el', molle.length > 1 ? String(i + 1) : '') };
      }
      case 'applicata': {
        const n = nome(f.origine) || 'F';
        return { simbolo: n.slice(0, 1), pedice: n.slice(1) };
      }
      default: {
        const altro = f.origine ? perId.get(f.origine) : undefined;
        if (altro && eMobile(altro)) {
          // contact between two bodies: N_AB on A, N_BA on B
          return { simbolo: base.simbolo, pedice: unisci(base.pedice, nome(f.corpo) + nome(altro.id)) };
        }
        const l = conteggio.get(`${f.tipo}|${f.corpo}`) ?? [];
        const numero = l.length > 1 ? String(l.indexOf(f.origine ?? '') + 1) : '';
        return { simbolo: base.simbolo, pedice: unisci(base.pedice, corpo + numero) };
      }
    }
  });
}

export const testoEtichetta = (e: Etichetta): string => (e.pedice ? `${e.simbolo}_${e.pedice}` : e.simbolo);
