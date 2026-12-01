// Units shown on screen and accepted as input (SPEC §8.3). Values are always SI internally
// (angles in radians); a unit is a symbol plus the factor that converts it to SI.
//
// Display units were approved by the teacher on 2026-12-01 (STATO.md, decision 12): prefixes only
// where they are common at school, lengths also in cm. Outside the range of the listed units the
// value goes to scientific notation in the base unit.

export type Dimensione =
  | 'lunghezza'
  | 'massa'
  | 'tempo'
  | 'forza'
  | 'energia'
  | 'potenza'
  | 'carica'
  | 'campoB'
  | 'campoE'
  | 'potenziale'
  | 'velocita'
  | 'accelerazione'
  | 'angolo'
  | 'velocitaAngolare'
  | 'accelerazioneAngolare'
  | 'quantitaDiMoto'
  | 'momentoForza'
  | 'momentoAngolare'
  | 'momentoInerzia'
  | 'costanteElastica'
  | 'adimensionale';

export interface Unita {
  readonly simbolo: string;
  /** Multiply a value in this unit by `fattore` to get SI. */
  readonly fattore: number;
}

export interface DefinizioneDimensione {
  /** The SI unit, used for scientific notation. */
  readonly base: Unita;
  /** Units used automatically for display, from the smallest to the largest. */
  readonly visualizzate: readonly Unita[];
  /** Further units accepted only when typed (all SI prefixes of the base unit, km/h, …). */
  readonly accettate: readonly Unita[];
  /** Whether a space goes between number and symbol ("30°", not "30 °"). */
  readonly spazio: boolean;
}

/** SI prefixes accepted on input. "u" is accepted for µ because it is easier to type. */
const PREFISSI: readonly (readonly [string, number])[] = [
  ['p', 1e-12],
  ['n', 1e-9],
  ['µ', 1e-6],
  ['μ', 1e-6],
  ['u', 1e-6],
  ['m', 1e-3],
  ['c', 1e-2],
  ['d', 1e-1],
  ['', 1],
  ['k', 1e3],
  ['M', 1e6],
  ['G', 1e9],
  ['T', 1e12],
];

function u(simbolo: string, fattore = 1): Unita {
  return { simbolo, fattore };
}

/** All SI prefixes of `simbolo`, with `fattoreBase` the SI factor of the unprefixed unit. */
function conPrefissi(simbolo: string, fattoreBase = 1): Unita[] {
  return PREFISSI.map(([p, f]) => u(p + simbolo, f * fattoreBase));
}

const MINUTO = 60;
const ORA = 3600;
const GIORNO = 86400;
const GRADO = Math.PI / 180;

export const DIMENSIONI: Readonly<Record<Dimensione, DefinizioneDimensione>> = {
  lunghezza: {
    base: u('m'),
    visualizzate: [u('mm', 1e-3), u('cm', 1e-2), u('m'), u('km', 1e3)],
    accettate: conPrefissi('m'),
    spazio: true,
  },
  massa: {
    base: u('kg'),
    visualizzate: [u('mg', 1e-6), u('g', 1e-3), u('kg')],
    accettate: [...conPrefissi('g', 1e-3), u('t', 1e3)],
    spazio: true,
  },
  tempo: {
    base: u('s'),
    visualizzate: [u('µs', 1e-6), u('ms', 1e-3), u('s'), u('min', MINUTO), u('h', ORA), u('giorni', GIORNO)],
    accettate: [
      ...conPrefissi('s'),
      u('min', MINUTO),
      u('h', ORA),
      u('d', GIORNO),
      u('giorno', GIORNO),
      u('giorni', GIORNO),
    ],
    spazio: true,
  },
  forza: {
    base: u('N'),
    visualizzate: [u('µN', 1e-6), u('mN', 1e-3), u('N'), u('kN', 1e3), u('MN', 1e6)],
    accettate: conPrefissi('N'),
    spazio: true,
  },
  energia: {
    base: u('J'),
    visualizzate: [u('mJ', 1e-3), u('J'), u('kJ', 1e3), u('MJ', 1e6)],
    accettate: conPrefissi('J'),
    spazio: true,
  },
  potenza: {
    base: u('W'),
    visualizzate: [u('mW', 1e-3), u('W'), u('kW', 1e3), u('MW', 1e6)],
    accettate: conPrefissi('W'),
    spazio: true,
  },
  carica: {
    base: u('C'),
    visualizzate: [u('pC', 1e-12), u('nC', 1e-9), u('µC', 1e-6), u('mC', 1e-3), u('C')],
    accettate: conPrefissi('C'),
    spazio: true,
  },
  campoB: {
    base: u('T'),
    visualizzate: [u('µT', 1e-6), u('mT', 1e-3), u('T')],
    accettate: conPrefissi('T'),
    spazio: true,
  },
  campoE: {
    base: u('N/C'),
    visualizzate: [u('N/C'), u('kN/C', 1e3), u('MN/C', 1e6)],
    accettate: [...conPrefissi('N/C'), ...conPrefissi('V/m')],
    spazio: true,
  },
  potenziale: {
    base: u('V'),
    visualizzate: [u('V')],
    accettate: conPrefissi('V'),
    spazio: true,
  },
  velocita: {
    base: u('m/s'),
    visualizzate: [u('m/s')],
    accettate: [u('m/s'), u('cm/s', 1e-2), u('mm/s', 1e-3), u('km/s', 1e3), u('km/h', 1 / 3.6)],
    spazio: true,
  },
  accelerazione: {
    base: u('m/s²'),
    visualizzate: [u('m/s²')],
    accettate: [u('m/s²'), u('m/s^2'), u('m/s2'), u('cm/s²', 1e-2), u('cm/s^2', 1e-2)],
    spazio: true,
  },
  angolo: {
    base: u('°', GRADO),
    visualizzate: [u('°', GRADO)],
    accettate: [u('°', GRADO), u('gradi', GRADO), u('grado', GRADO), u('rad'), u('mrad', 1e-3)],
    spazio: false,
  },
  velocitaAngolare: {
    base: u('rad/s'),
    visualizzate: [u('rad/s')],
    accettate: [u('rad/s'), u('°/s', GRADO), u('giri/s', 2 * Math.PI), u('giri/min', (2 * Math.PI) / 60)],
    spazio: true,
  },
  accelerazioneAngolare: {
    base: u('rad/s²'),
    visualizzate: [u('rad/s²')],
    accettate: [u('rad/s²'), u('rad/s^2'), u('rad/s2')],
    spazio: true,
  },
  quantitaDiMoto: {
    base: u('kg·m/s'),
    visualizzate: [u('kg·m/s')],
    accettate: [u('kg·m/s'), u('kg*m/s'), u('kgm/s'), u('N·s'), u('N*s'), u('Ns')],
    spazio: true,
  },
  momentoForza: {
    base: u('N·m'),
    visualizzate: [u('N·m')],
    accettate: [u('N·m'), u('N*m'), u('Nm')],
    spazio: true,
  },
  momentoAngolare: {
    base: u('kg·m²/s'),
    visualizzate: [u('kg·m²/s')],
    accettate: [u('kg·m²/s'), u('kg*m^2/s'), u('kgm^2/s'), u('J·s'), u('J*s'), u('Js')],
    spazio: true,
  },
  momentoInerzia: {
    base: u('kg·m²'),
    visualizzate: [u('kg·m²')],
    accettate: [u('kg·m²'), u('kg*m^2'), u('kgm^2'), u('kg·m^2'), u('kgm2')],
    spazio: true,
  },
  costanteElastica: {
    base: u('N/m'),
    visualizzate: [u('N/m'), u('kN/m', 1e3)],
    accettate: [...conPrefissi('N/m'), u('N/cm', 100)],
    spazio: true,
  },
  adimensionale: {
    base: u(''),
    visualizzate: [u('')],
    accettate: [u(''), u('%', 0.01)],
    spazio: false,
  },
};

/** Finds the unit typed by the user among those accepted for `dimensione`. */
export function trovaUnita(dimensione: Dimensione, simbolo: string): Unita | undefined {
  return DIMENSIONI[dimensione].accettate.find((un) => un.simbolo === simbolo);
}

/** Finds the dimension a unit belongs to, to explain "5 N" typed in a mass field. */
export function dimensioneDi(simbolo: string): Dimensione | undefined {
  for (const [nome, def] of Object.entries(DIMENSIONI) as [Dimensione, DefinizioneDimensione][]) {
    if (simbolo !== '' && def.accettate.some((un) => un.simbolo === simbolo)) return nome;
  }
  return undefined;
}
