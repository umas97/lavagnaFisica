// A formula in KaTeX. Until KaTeX has loaded (a few ms, from the precache) the source shows.
import { useEffect, useState } from 'react';
import stili from './Ispettore.module.css';

type Katex = (typeof import('./katexPigro'))['default'];
let katex: Katex | null = null;
let caricamento: Promise<Katex> | null = null;

function carica(): Promise<Katex> {
  caricamento ??= import('./katexPigro').then((m) => (katex = m.default));
  return caricamento;
}

export function Formula({ tex, blocco = false }: { readonly tex: string; readonly blocco?: boolean }) {
  const [k, setK] = useState<Katex | null>(katex);
  useEffect(() => {
    if (!k) void carica().then(setK);
  }, [k]);
  if (!k) return <code className={stili.formulaSorgente}>{tex}</code>;
  // KaTeX escapes its input; throwOnError false shows a bad formula in red instead of crashing
  const html = k.renderToString(tex, { throwOnError: false, displayMode: blocco, output: 'htmlAndMathml' });
  return <span className={stili.formula} dangerouslySetInnerHTML={{ __html: html }} />;
}
