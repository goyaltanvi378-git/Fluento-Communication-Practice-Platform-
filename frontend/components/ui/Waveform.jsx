import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Canvas waveform. With an AnalyserNode it shows the real live microphone level;
 * otherwise it shows a calm idle animation.
 */
export default function Waveform({ analyser = null, active = false, height = 110 }) {
  const canvasRef = useRef(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const styles = getComputedStyle(document.documentElement);
    const c1 = styles.getPropertyValue('--primary').trim() || '#7657F6';
    const c2 = styles.getPropertyValue('--secondary').trim() || '#6C9BFF';
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    let raf;
    let t = 0;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;

      const bars = Math.max(20, Math.floor(w / 9));
      const gap = w / bars;
      if (analyser && data && active) analyser.getByteFrequencyData(data);
      t += 0.05;
      for (let i = 0; i < bars; i += 1) {
        let amp;
        if (analyser && data && active) {
          const idx = Math.floor((i / bars) * (data.length * 0.7));
          amp = data[idx] / 255;
        } else {
          amp = 0.08 + 0.05 * Math.sin(t + i * 0.35);
        }
        const bh = Math.max(3, amp * h * 0.95);
        const x = i * gap + gap * 0.2;
        const bw = gap * 0.6;
        const y = (h - bh) / 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, bw / 2);
        else ctx.rect(x, y, bw, bh);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [analyser, active, theme]);

  return <canvas ref={canvasRef} className="wave" style={{ height }} aria-hidden="true" />;
}
