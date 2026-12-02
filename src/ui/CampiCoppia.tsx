// Friction of a pair (SPEC §6.2): with two objects selected, the coefficients between them can be
// set by hand. Without a setting a body–surface pair uses the surface's material and two bodies
// are smooth.
import type { Oggetto } from '../fisica/modello/scena';
import { isCorpo, type CoppiaAttrito } from '../fisica/modello/scena';
import type { Materiale } from '../fisica/modello/superfici';
import { t } from '../i18n';
import { useDocumento } from '../stato/documento';
import { CampoGrandezza } from './CampoGrandezza';
import comuni from './comuni.module.css';
import stili from './Ispettore.module.css';

const LISCIO: Materiale = { muStatico: 0, muDinamico: 0, liscia: true };

export function CampiCoppia({ a, b }: { readonly a: Oggetto; readonly b: Oggetto }) {
  const coppie = useDocumento((s) => s.documento.scena.coppie);
  const restituzione = useDocumento((s) => s.documento.scena.parametri.restituzione);
  if (!isCorpo(a) && !isCorpo(b)) return null;
  const impostata = coppie?.find((c) => (c.a === a.id && c.b === b.id) || (c.a === b.id && c.b === a.id));
  const superficie = 'materiale' in a ? a.materiale : 'materiale' in b ? b.materiale : null;
  const m = impostata?.materiale ?? superficie ?? LISCIO;
  const nome = (o: Oggetto) => ('nome' in o ? o.nome : '');

  const scrivi = (r: (m: Materiale, c: CoppiaAttrito) => void) =>
    useDocumento.getState().modifica((s) => {
      s.coppie ??= [];
      let c = s.coppie.find((x) => (x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id));
      if (!c) {
        c = { a: a.id, b: b.id, materiale: { ...m } };
        s.coppie.push(c);
      }
      r(c.materiale, c);
    });

  return (
    <section className={stili.grandezze}>
      <h3 className={comuni.etichetta}>{t('ispettore.attritoCoppia', { a: nome(a), b: nome(b) })}</h3>
      <p className={stili.nota}>
        {impostata
          ? t('ispettore.coppiaImpostata')
          : superficie
            ? t('ispettore.coppiaSuperficie')
            : t('ispettore.coppiaLiscia')}
      </p>
      <label className={stili.spunta}>
        <input
          type="checkbox"
          checked={m.liscia}
          onChange={(e) => scrivi((x) => (x.liscia = e.target.checked))}
        />
        {t('ispettore.liscia')}
      </label>
      {!m.liscia && (
        <div className={stili.coppia}>
          <CampoGrandezza
            etichetta={t('ispettore.muStatico')}
            valore={m.muStatico}
            dimensione="adimensionale"
            vincolo="nonNegativo"
            onCambia={(v) => scrivi((x) => (x.muStatico = v))}
          />
          <CampoGrandezza
            etichetta={t('ispettore.muDinamico')}
            valore={m.muDinamico}
            dimensione="adimensionale"
            vincolo="nonNegativo"
            onCambia={(v) => scrivi((x) => (x.muDinamico = v))}
          />
        </div>
      )}
      <CampoGrandezza
        etichetta={t('ispettore.restituzioneCoppia')}
        valore={impostata?.restituzione ?? restituzione}
        dimensione="adimensionale"
        vincolo="frazione"
        onCambia={(v) => scrivi((_m, c) => (c.restituzione = v))}
      />
      {impostata && (
        <button
          type="button"
          className={comuni.pulsante}
          onClick={() =>
            useDocumento.getState().modifica((s) => {
              s.coppie = (s.coppie ?? []).filter(
                (x) => !((x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id)),
              );
            })
          }
        >
          {t('ispettore.coppiaRipristina')}
        </button>
      )}
    </section>
  );
}
