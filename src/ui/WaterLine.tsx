import { useEffect, useRef } from 'react';
import { prefersReducedMotion, subscribeSettings } from '../a11y/settings';

/**
 * A calm water surface for the bottom of the start screen (the one moving thing on the page).
 * Three slow, overlapping waves drawn on a canvas, in the colour the page asks for (--h-wave).
 * It stands still when Calm screen is on, when the computer asks for less motion, when the tab is hidden
 * and when it is scrolled out of view.
 */
const LAYERS = [
  { y: 0.5, amp: 9, len: 620, speed: 0.1, alpha: 0.1 },
  { y: 0.64, amp: 12, len: 440, speed: -0.07, alpha: 0.14 },
  { y: 0.78, amp: 8, len: 300, speed: 0.15, alpha: 0.2 },
];

export function WaterLine() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    let w = 0;
    let h = 0;
    let raf = 0;
    let inView = true;
    let rgb = '41 151 255';
    const t0 = performance.now();

    const readColour = () => {
      const v = getComputedStyle(cv).getPropertyValue('--h-wave').trim();
      if (v) rgb = v;
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const L of LAYERS) {
        ctx.beginPath();
        for (let x = 0; x <= w + 8; x += 8) {
          const y = h * L.y + Math.sin((x / L.len + t * L.speed) * Math.PI * 2) * L.amp + Math.sin((x / (L.len * 0.43) + t * L.speed * 1.7) * Math.PI * 2) * L.amp * 0.35;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, h * L.y - L.amp, 0, h);
        g.addColorStop(0, `rgb(${rgb} / ${L.alpha})`);
        g.addColorStop(1, `rgb(${rgb} / 0)`);
        ctx.fillStyle = g;
        ctx.fill();
      }
    };
    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      cv.width = Math.max(1, Math.round(w * dpr));
      cv.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      readColour();
      draw((performance.now() - t0) / 1000);
    };
    const loop = (now: number) => {
      raf = 0;
      if (prefersReducedMotion() || !inView || document.hidden) return;
      draw((now - t0) / 1000);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && !prefersReducedMotion() && inView && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    const io = new IntersectionObserver((e) => {
      inView = !!e[0]?.isIntersecting;
      start();
    });
    io.observe(cv);
    const mo = new MutationObserver(() => {
      readColour();
      draw((performance.now() - t0) / 1000);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-contrast'] });
    const unsub = subscribeSettings(() => {
      if (prefersReducedMotion()) draw(0);
      start();
    });
    document.addEventListener('visibilitychange', start);
    resize();
    start();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      unsub();
      document.removeEventListener('visibilitychange', start);
    };
  }, []);

  return <canvas ref={ref} className="h-water" aria-hidden="true" />;
}
