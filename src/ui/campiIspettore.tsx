// Fields shared by the inspector panels: each change is one undo step.
import type { Draft } from 'immer';
import type { Oggetto } from '../fisica/modello/scena';
import { t } from '../i18n';
import { useDocumento } from '../stato/documento';
import { CampoGrandezza, type Vincolo } from './CampoGrandezza';
import stili from './Ispettore.module.css';

export type Bozza = Draft<Oggetto>;

export function cambia(id: string, ricetta: (o: Bozza) => void): void {
  useDocumento.getState().modifica((s) => {
    const o = s.oggetti.find((x) => x.id === id);
    if (o) ricetta(o as Bozza);
  });
}

export function Scelta<T extends string>(props: {
  readonly etichetta: string;
  readonly valore: T;
  readonly opzioni: readonly T[];
  readonly testo: (v: T) => string;
  readonly onCambia: (v: T) => void;
}) {
  return (
    <label className={stili.campo}>
      <span className={stili.etichettaCampo}>{props.etichetta}</span>
      <select
        className={stili.input}
        value={props.valore}
        onChange={(e) => props.onCambia(e.target.value as T)}
      >
        {props.opzioni.map((o) => (
          <option key={o} value={o}>
            {props.testo(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Spunta(props: {
  readonly etichetta: string;
  readonly valore: boolean;
  readonly onCambia: (v: boolean) => void;
}) {
  return (
    <label className={stili.spunta}>
      <input type="checkbox" checked={props.valore} onChange={(e) => props.onCambia(e.target.checked)} />
      {props.etichetta}
    </label>
  );
}

export function CampoNome({ o }: { readonly o: Oggetto & { nome: string } }) {
  return (
    <label className={stili.campo}>
      <span className={stili.etichettaCampo}>{t('ispettore.nome')}</span>
      <input
        key={o.nome}
        className={stili.input}
        defaultValue={o.nome}
        maxLength={40}
        onBlur={(e) => {
          const nome = e.target.value.trim();
          if (nome && nome !== o.nome) cambia(o.id, (b) => void ('nome' in b && (b.nome = nome)));
          else e.target.value = o.nome;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </label>
  );
}

export function Numero(props: {
  readonly id: string;
  readonly chiave: Parameters<typeof t>[0];
  readonly valore: number;
  readonly dimensione: Parameters<typeof CampoGrandezza>[0]['dimensione'];
  readonly vincolo?: Vincolo;
  readonly scrivi: (o: Bozza, v: number) => void;
}) {
  return (
    <CampoGrandezza
      etichetta={t(props.chiave)}
      valore={props.valore}
      dimensione={props.dimensione}
      vincolo={props.vincolo ?? null}
      onCambia={(v) => cambia(props.id, (o) => props.scrivi(o, v))}
    />
  );
}
