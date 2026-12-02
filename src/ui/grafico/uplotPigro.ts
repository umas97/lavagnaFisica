// uPlot and its stylesheet, in a chunk of their own: loaded the first time a graph is shown
// (SPEC §17: uPlot is not in the initial bundle).
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

export default uPlot;
