// Modal window in the site's panel style: native <dialog> (focus trap, Esc, backdrop) with a
// header strip and a close button that is always visible (SPEC §10.2).
import { useEffect, useId, useRef, type ReactNode } from 'react';
import comuni from './comuni.module.css';
import stili from './Dialogo.module.css';

export function Dialogo(props: {
  readonly aperto: boolean;
  readonly titolo: string;
  readonly chiudi: string;
  readonly onChiudi: () => void;
  readonly largo?: boolean;
  readonly children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titoloId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.aperto && !d.open) d.showModal();
    if (!props.aperto && d.open) d.close();
  }, [props.aperto]);

  return (
    <dialog
      ref={ref}
      className={`${stili.dialogo} ${props.largo ? stili.largo : ''}`}
      aria-labelledby={titoloId}
      onClose={props.onChiudi}
    >
      {props.aperto && (
        <>
          <header className={comuni.pannelloTesta}>
            <h2 id={titoloId}>{props.titolo}</h2>
            <button type="button" className={comuni.pulsante} onClick={props.onChiudi}>
              {props.chiudi}
            </button>
          </header>
          <div className={`${comuni.pannelloCorpo} ${stili.corpo}`}>{props.children}</div>
        </>
      )}
    </dialog>
  );
}
