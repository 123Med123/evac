import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { prefersReducedMotion, useSettings } from '../../a11y/settings';
import './bits.css';

/**
 * A small kit of motion components for the start screen, written for this project and inspired by the
 * copy-and-paste component style of React Bits (https://reactbits.dev). Every one of them stands still
 * (and stays fully readable) when the player asks for a calm screen or the computer asks for reduced motion.
 */

/** True when animation should be off (the Calm screen setting, or the operating-system preference). */
function useCalm(): boolean {
  const s = useSettings();
  return prefersReducedMotion(s);
}

/** Soft drifting colour behind the hero: three blurred blobs that slowly move. */
export function Aurora({ className = '' }: { className?: string }) {
  const calm = useCalm();
  return (
    <div className={`bits-aurora ${className}`} data-calm={calm} aria-hidden>
      <span />
      <span />
      <span />
    </div>
  );
}

/** Text with a light sweep that passes across it. */
export function ShinyText({ children, className = '' }: { children: ReactNode; className?: string }) {
  const calm = useCalm();
  return (
    <span className={`bits-shiny ${className}`} data-calm={calm}>
      {children}
    </span>
  );
}

/** A sentence that comes into focus one word at a time. */
export function BlurText({ text, className = '', stepMs = 70 }: { text: string; className?: string; stepMs?: number }) {
  const calm = useCalm();
  return (
    <span className={`bits-blur ${className}`} data-calm={calm} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden style={{ '--d': `${i * stepMs}ms` } as CSSProperties}>
          {w}&nbsp;
        </span>
      ))}
    </span>
  );
}

/** A number that counts up to its value once, when it first appears. */
export function CountUp({ to, suffix = '', durationMs = 1100 }: { to: number; suffix?: string; durationMs?: number }) {
  const calm = useCalm();
  const [v, setV] = useState(calm ? to : 0);
  useEffect(() => {
    if (calm) {
      setV(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, calm, durationMs]);
  return (
    <span className="bits-count">
      {v}
      {suffix}
    </span>
  );
}

/** A card with a soft spotlight that follows the pointer. Works as a button when given onClick. */
export function SpotlightCard({
  children,
  onClick,
  className = '',
  active,
  label,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  active?: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const move = (e: PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  if (!onClick) {
    return (
      <div className={`bits-spot ${className}`} onPointerMove={move}>
        {children}
      </div>
    );
  }
  return (
    <button
      ref={ref}
      type="button"
      className={`bits-spot ${className}`}
      onPointerMove={move}
      onClick={onClick}
      data-on={active ? 'true' : undefined}
      aria-pressed={active === undefined ? undefined : active}
      aria-label={label}
    >
      {children}
    </button>
  );
}

/** A button with a slowly travelling glow along its border. */
export function StarBorder({ children, type = 'button', onClick, disabled }: { children: ReactNode; type?: 'button' | 'submit'; onClick?: () => void; disabled?: boolean }) {
  const calm = useCalm();
  return (
    <button type={type} className="bits-star" data-calm={calm} onClick={onClick} disabled={disabled}>
      <span className="bits-star-glow" aria-hidden />
      <span className="bits-star-face">{children}</span>
    </button>
  );
}

/** Items that rise into place one after another. */
export function Stagger({ children, stepMs = 60, className = '' }: { children: ReactNode[]; stepMs?: number; className?: string }) {
  const calm = useCalm();
  return (
    <div className={`bits-stagger ${className}`} data-calm={calm}>
      {children.map((c, i) => (
        <div key={i} style={{ '--d': `${i * stepMs}ms` } as CSSProperties}>
          {c}
        </div>
      ))}
    </div>
  );
}
