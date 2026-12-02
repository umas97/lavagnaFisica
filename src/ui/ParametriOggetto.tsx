// The editable parameters of one object in the inspector (SPEC §8.4: parameters at the top).
// Each change is one undo step.
import { COLORI_ANNOTAZIONE } from '../fisica/modello/annotazioni';
import { DISTRIBUZIONI } from '../fisica/modello/corpi';
import { isCollegamento, isCorpo, isSuperficie, type Oggetto } from '../fisica/modello/scena';
import type { Materiale } from '../fisica/modello/superfici';
import { t } from '../i18n';
import { useDocumento } from '../stato/documento';
import { MASSA_CUNEO, nomeCorpoLibero } from '../stato/nuoviOggetti';
import { CampiCollegamento } from './CampiCollegamento';
import { cambia, CampoNome, Numero, Scelta, Spunta, type Bozza } from './campiIspettore';
import stili from './Ispettore.module.css';

function CampiMateriale({ id, m }: { readonly id: string; readonly m: Materiale }) {
  const scriviMateriale = (r: (m: Materiale) => void) =>
    cambia(id, (o) => void ('materiale' in o && r(o.materiale)));
  return (
    <>
      <Spunta
        etichetta={t('ispettore.liscia')}
        valore={m.liscia}
        onCambia={(v) => scriviMateriale((x) => (x.liscia = v))}
      />
      {!m.liscia && (
        <div className={stili.coppia}>
          <Numero
            id={id}
            chiave="ispettore.muStatico"
            valore={m.muStatico}
            dimensione="adimensionale"
            vincolo="nonNegativo"
            scrivi={(o, v) => void ('materiale' in o && (o.materiale.muStatico = v))}
          />
          <Numero
            id={id}
            chiave="ispettore.muDinamico"
            valore={m.muDinamico}
            dimensione="adimensionale"
            vincolo="nonNegativo"
            scrivi={(o, v) => void ('materiale' in o && (o.materiale.muDinamico = v))}
          />
        </div>
      )}
    </>
  );
}

/** A fixed plane becomes a movable wedge with 5 kg and the first free letter (decisions 38, 42). */
function rendiMobile(id: string, mobile: boolean): void {
  useDocumento.getState().modifica((s) => {
    const o = s.oggetti.find((x) => x.id === id);
    if (o?.tipo !== 'piano_inclinato') return;
    o.cuneo = mobile ? { massa: MASSA_CUNEO, lettera: nomeCorpoLibero(s.oggetti as Oggetto[]) } : null;
  });
}

function CampoLettera({ id, lettera }: { readonly id: string; readonly lettera: string }) {
  return (
    <label className={stili.campo}>
      <span className={stili.etichettaCampo}>{t('ispettore.lettera')}</span>
      <input
        key={lettera}
        className={stili.input}
        defaultValue={lettera}
        maxLength={4}
        onBlur={(e) => {
          const nuova = e.target.value.replace(/\s+/g, '');
          if (nuova && nuova !== lettera)
            cambia(id, (b) => void (b.tipo === 'piano_inclinato' && b.cuneo && (b.cuneo.lettera = nuova)));
          else e.target.value = lettera;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </label>
  );
}

function Posizione({ id, p }: { readonly id: string; readonly p: { x: number; y: number } }) {
  return (
    <div className={stili.coppia}>
      <Numero
        id={id}
        chiave="ispettore.x"
        valore={p.x}
        dimensione="lunghezza"
        scrivi={(o, v) => void ('posizione' in o && (o.posizione.x = v))}
      />
      <Numero
        id={id}
        chiave="ispettore.y"
        valore={p.y}
        dimensione="lunghezza"
        scrivi={(o, v) => void ('posizione' in o && (o.posizione.y = v))}
      />
    </div>
  );
}

/**
 * Initial velocity as modulus and direction, like an applied force («v₀ = 10 m/s a 30°»). Changing
 * one keeps the other; a body at rest keeps its last direction at 0°.
 */
function VelocitaIniziale({ id, v }: { readonly id: string; readonly v: { x: number; y: number } }) {
  const modulo = Math.hypot(v.x, v.y);
  const direzione = modulo > 0 ? Math.atan2(v.y, v.x) : 0;
  const scrivi = (b: Bozza, m: number, a: number) => {
    if (!('velocita' in b)) return;
    b.velocita = { x: m * Math.cos(a), y: m * Math.sin(a) };
  };
  return (
    <div className={stili.coppia}>
      <Numero
        id={id}
        chiave="ispettore.velocitaIniziale"
        valore={modulo}
        dimensione="velocita"
        vincolo="nonNegativo"
        scrivi={(b, m) => scrivi(b, m, direzione)}
      />
      <Numero
        id={id}
        chiave="ispettore.direzioneVelocita"
        valore={direzione}
        dimensione="angolo"
        scrivi={(b, a) => scrivi(b, modulo, a)}
      />
    </div>
  );
}

export function ParametriOggetto({ o }: { readonly o: Oggetto }) {
  const id = o.id;
  if (isCorpo(o)) {
    return (
      <>
        <CampoNome o={o} />
        <Numero
          id={id}
          chiave="ispettore.massa"
          valore={o.massa}
          dimensione="massa"
          vincolo="positivo"
          scrivi={(b, v) => void (isCorpo(b as Oggetto) && ((b as { massa: number }).massa = v))}
        />
        {o.tipo === 'blocco' && (
          <div className={stili.coppia}>
            <Numero
              id={id}
              chiave="ispettore.larghezza"
              valore={o.larghezza}
              dimensione="lunghezza"
              vincolo="positivo"
              scrivi={(b, v) => void (b.tipo === 'blocco' && (b.larghezza = v))}
            />
            <Numero
              id={id}
              chiave="ispettore.altezza"
              valore={o.altezza}
              dimensione="lunghezza"
              vincolo="positivo"
              scrivi={(b, v) => void (b.tipo === 'blocco' && (b.altezza = v))}
            />
          </div>
        )}
        {o.tipo === 'disco' && (
          <>
            <Numero
              id={id}
              chiave="ispettore.raggio"
              valore={o.raggio}
              dimensione="lunghezza"
              vincolo="positivo"
              scrivi={(b, v) => void (b.tipo === 'disco' && (b.raggio = v))}
            />
            <Scelta
              etichetta={t('ispettore.distribuzione')}
              valore={o.distribuzione}
              opzioni={DISTRIBUZIONI}
              testo={(d) => t(`ispettore.distribuzione.${d}`)}
              onCambia={(d) => cambia(id, (b) => void (b.tipo === 'disco' && (b.distribuzione = d)))}
            />
          </>
        )}
        {o.tipo === 'asta' && (
          <Numero
            id={id}
            chiave="ispettore.lunghezza"
            valore={o.lunghezza}
            dimensione="lunghezza"
            vincolo="positivo"
            scrivi={(b, v) => void (b.tipo === 'asta' && (b.lunghezza = v))}
          />
        )}
        {o.tipo === 'punto' && (
          <Numero
            id={id}
            chiave="ispettore.raggioGrafico"
            valore={o.raggioGrafico}
            dimensione="lunghezza"
            vincolo="positivo"
            scrivi={(b, v) => void (b.tipo === 'punto' && (b.raggioGrafico = v))}
          />
        )}
        {o.tipo !== 'punto' && (
          <Numero
            id={id}
            chiave="ispettore.angolo"
            valore={o.angolo}
            dimensione="angolo"
            scrivi={(b, v) => void ('angolo' in b && (b.angolo = v))}
          />
        )}
        <Posizione id={id} p={o.posizione} />
        {!o.fisso && <VelocitaIniziale id={id} v={o.velocita} />}
        <Numero
          id={id}
          chiave="ispettore.carica"
          valore={o.carica}
          dimensione="carica"
          scrivi={(b, v) => void (isCorpo(b as Oggetto) && ((b as { carica: number }).carica = v))}
        />
        <Spunta
          etichetta={t('ispettore.fisso')}
          valore={o.fisso}
          onCambia={(v) =>
            cambia(id, (b) => void (isCorpo(b as Oggetto) && ((b as { fisso: boolean }).fisso = v)))
          }
        />
      </>
    );
  }
  if (isSuperficie(o)) {
    return (
      <>
        <CampoNome o={o} />
        {o.tipo === 'suolo' && (
          <Numero
            id={id}
            chiave="ispettore.quota"
            valore={o.quota}
            dimensione="lunghezza"
            scrivi={(b, v) => void (b.tipo === 'suolo' && (b.quota = v))}
          />
        )}
        {o.tipo === 'piano_inclinato' && (
          <>
            <Numero
              id={id}
              chiave="ispettore.inclinazione"
              valore={o.angolo}
              dimensione="angolo"
              vincolo={{ min: 0, max: Math.PI / 2 }}
              scrivi={(b, v) => void (b.tipo === 'piano_inclinato' && (b.angolo = v))}
            />
            <Numero
              id={id}
              chiave="ispettore.lunghezza"
              valore={o.lunghezza}
              dimensione="lunghezza"
              vincolo="positivo"
              scrivi={(b, v) => void (b.tipo === 'piano_inclinato' && (b.lunghezza = v))}
            />
            <Scelta
              etichetta={t('ispettore.verso')}
              valore={o.verso}
              opzioni={['destra', 'sinistra'] as const}
              testo={(v) => t(`ispettore.verso.${v}`)}
              onCambia={(v) => cambia(id, (b) => void (b.tipo === 'piano_inclinato' && (b.verso = v)))}
            />
            <Posizione id={id} p={o.posizione} />
            <Spunta
              etichetta={t('ispettore.mobile')}
              valore={o.cuneo !== null}
              onCambia={(v) => rendiMobile(id, v)}
            />
            {o.cuneo && (
              <>
                <CampoLettera id={id} lettera={o.cuneo.lettera} />
                <Numero
                  id={id}
                  chiave="ispettore.massa"
                  valore={o.cuneo.massa}
                  dimensione="massa"
                  vincolo="positivo"
                  scrivi={(b, v) => void (b.tipo === 'piano_inclinato' && b.cuneo && (b.cuneo.massa = v))}
                />
              </>
            )}
          </>
        )}
        {o.tipo === 'parete' && (
          <>
            <Numero
              id={id}
              chiave="ispettore.altezza"
              valore={o.altezza}
              dimensione="lunghezza"
              vincolo="positivo"
              scrivi={(b, v) => void (b.tipo === 'parete' && (b.altezza = v))}
            />
            <Scelta
              etichetta={t('ispettore.lato')}
              valore={o.lato}
              opzioni={['destra', 'sinistra'] as const}
              testo={(v) => t(`ispettore.lato.${v}`)}
              onCambia={(v) => cambia(id, (b) => void (b.tipo === 'parete' && (b.lato = v)))}
            />
            <Posizione id={id} p={o.posizione} />
          </>
        )}
        {o.tipo === 'guida_circolare' && (
          <>
            <Numero
              id={id}
              chiave="ispettore.raggio"
              valore={o.raggio}
              dimensione="lunghezza"
              vincolo="positivo"
              scrivi={(b, v) => void (b.tipo === 'guida_circolare' && (b.raggio = v))}
            />
            <Spunta
              etichetta={t('ispettore.interna')}
              valore={o.interna}
              onCambia={(v) => cambia(id, (b) => void (b.tipo === 'guida_circolare' && (b.interna = v)))}
            />
          </>
        )}
        <CampiMateriale id={id} m={o.materiale} />
      </>
    );
  }
  if (isCollegamento(o)) return <CampiCollegamento o={o} />;
  if (o.tipo === 'testo') {
    return (
      <>
        <label className={stili.campo}>
          <span className={stili.etichettaCampo}>{t('ispettore.testo')}</span>
          <textarea
            key={o.testo}
            className={stili.input}
            rows={3}
            defaultValue={o.testo}
            onBlur={(e) => {
              const v = e.target.value;
              if (v !== o.testo) cambia(id, (b) => void (b.tipo === 'testo' && (b.testo = v)));
            }}
          />
        </label>
        <Numero
          id={id}
          chiave="ispettore.dimensione"
          valore={o.dimensione}
          dimensione="adimensionale"
          vincolo={{ min: 5, max: 200 }}
          scrivi={(b, v) => void (b.tipo === 'testo' && (b.dimensione = v))}
        />
      </>
    );
  }
  return (
    <Scelta
      etichetta={t('ispettore.colore')}
      valore={o.colore}
      opzioni={COLORI_ANNOTAZIONE}
      testo={(c) => t(`colore.${c}`)}
      onCambia={(c) =>
        cambia(id, (b) => void ((b.tipo === 'tratto' || b.tipo === 'freccia') && (b.colore = c)))
      }
    />
  );
}
