// A field for a physical value (SPEC §8.3): it accepts a number with unit and prefix ("200 g",
// "1,5 kN", "30°") and converts it to SI; an incompatible unit is an error shown in the field,
// never a wrong value accepted in silence. The value is written on Enter or when leaving the field.
import { useId, useState } from 'react';
import { formatta } from '../formato/formatta';
import { leggi } from '../formato/leggi';
import type { Dimensione } from '../formato/unita';
import { t, type ChiaveTesto } from '../i18n';
import stili from './Ispettore.module.css';

export type Vincolo =
  | 'positivo'
  | 'nonNegativo'
  /** 0 ≤ v ≤ 1 (a coefficient of restitution). */
  | 'frazione'
  | { readonly min: number; readonly max: number }
  | null;

/**
 * The value as it appears in the field: up to 6 significant digits, without the trailing zeros
 * that the display format keeps (so "1,5 kg" stays "1,5 kg" while editing).
 */
export function testoPerCampo(valore: number, dimensione: Dimensione): string {
  const f = formatta(valore, dimensione, { cifre: 6 });
  const numero = f.numero.replace(/,(\d*?)0+(?=$|·)/, (_m, cifre: string) => (cifre ? `,${cifre}` : ''));
  return f.unita
    ? `${numero}${f.testo.slice(f.numero.length, f.testo.length - f.unita.length)}${f.unita}`
    : numero;
}

function controlla(valore: number, vincolo: Vincolo): ChiaveTesto | null {
  if (vincolo === 'positivo' && !(valore > 0)) return 'campo.errore.positivo';
  if (vincolo === 'nonNegativo' && !(valore >= 0)) return 'campo.errore.nonNegativo';
  if (vincolo === 'frazione' && !(valore >= 0 && valore <= 1)) return 'campo.errore.frazione';
  if (vincolo && typeof vincolo === 'object' && !(valore > vincolo.min && valore < vincolo.max))
    return 'campo.errore.intervallo';
  return null;
}

export function CampoGrandezza(props: {
  readonly etichetta: string;
  readonly valore: number;
  readonly dimensione: Dimensione;
  readonly vincolo?: Vincolo;
  readonly disabilitato?: boolean;
  readonly onCambia: (valoreSI: number) => void;
}) {
  const { valore, dimensione } = props;
  const id = useId();
  const formattato = testoPerCampo(valore, dimensione);
  const [testo, setTesto] = useState(formattato);
  const [errore, setErrore] = useState<ChiaveTesto | null>(null);
  const [visto, setVisto] = useState(formattato);

  // follows the value when it changes elsewhere (drag, undo): state adjusted during render
  if (formattato !== visto) {
    setVisto(formattato);
    setTesto(formattato);
    setErrore(null);
  }

  const conferma = () => {
    if (testo === testoPerCampo(valore, dimensione)) {
      setErrore(null);
      return;
    }
    const letto = leggi(testo, dimensione);
    if (!letto.ok) {
      setErrore(`campo.errore.${letto.errore}`);
      return;
    }
    const problema = controlla(letto.valore, props.vincolo ?? null);
    if (problema) {
      setErrore(problema);
      return;
    }
    setErrore(null);
    if (letto.valore !== valore) props.onCambia(letto.valore);
    else setTesto(testoPerCampo(valore, dimensione));
  };

  return (
    <div className={stili.campo}>
      <label htmlFor={id} className={stili.etichettaCampo}>
        {props.etichetta}
      </label>
      <input
        id={id}
        className={stili.input}
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        value={testo}
        disabled={props.disabilitato}
        aria-invalid={errore !== null}
        aria-describedby={errore ? `${id}-errore` : undefined}
        onChange={(e) => setTesto(e.target.value)}
        onBlur={conferma}
        onKeyDown={(e) => {
          if (e.key === 'Enter') conferma();
          if (e.key === 'Escape') {
            setTesto(testoPerCampo(valore, dimensione));
            setErrore(null);
          }
        }}
      />
      {errore && (
        <p id={`${id}-errore`} className={stili.errore} role="alert">
          {t(errore)}
        </p>
      )}
    </div>
  );
}
