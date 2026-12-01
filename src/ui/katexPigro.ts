// KaTeX and its stylesheet, in a chunk of their own: loaded the first time a formula is shown
// (SPEC §17: KaTeX is not in the initial bundle). Fonts come from the bundle (SPEC §2.2).
import katex from 'katex';
import 'katex/dist/katex.min.css';

export default katex;
