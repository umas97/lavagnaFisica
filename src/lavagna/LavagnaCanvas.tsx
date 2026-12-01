// The single React component that hosts the board canvas (SPEC §4, §9). React never draws the
// board: from Phase 1 the renderer in src/lavagna/ owns this canvas. For now it only keeps the
// canvas sharp on high-density screens and paints the background.
import { useEffect, useRef } from 'react';
import { t } from '../i18n';
import stili from './LavagnaCanvas.module.css';

export function LavagnaCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const disegna = () => {
      const dpr = window.devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--lavagna-fondo').trim() || '#fff';
      ctx.fillRect(0, 0, width, height);
    };

    const osservatore = new ResizeObserver(disegna);
    osservatore.observe(canvas);
    // Theme changes (system or settings) change the background token
    const tema = new MutationObserver(disegna);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', disegna);
    return () => {
      osservatore.disconnect();
      tema.disconnect();
      media.removeEventListener('change', disegna);
    };
  }, []);

  return (
    <div className={stili.contenitore}>
      <canvas ref={canvasRef} className={stili.canvas} aria-label={t('lavagna.descrizione')} role="img" />
      <p className={stili.segnaposto}>{t('lavagna.segnaposto')}</p>
    </div>
  );
}
