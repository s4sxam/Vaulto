import React, { useEffect, useRef, useState } from 'react';

interface RippleDot {
  id: number;
  x: number;
  y: number;
  size: number;
  accent: string;
}

const MAX_RIPPLES = 4;
const RIPPLE_DURATION_MS = 460;

/**
 * Lightweight, compositor-only pointer-down ripple layer for tactile button clicks.
 * Uses a fixed pointer-events-none overlay so it never mutates React button children
 * or causes layout thrash. LiquidButton handles its own clipped inner ripple.
 */
export const ClickRipple: React.FC = () => {
  const [ripples, setRipples] = useState<RippleDot[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLElement>(
        'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), [role="tab"]'
      );
      if (!btn) return;
      if (btn.hasAttribute('data-no-ripple') || btn.hasAttribute('data-liquid-btn')) {
        return;
      }

      const rect = btn.getBoundingClientRect();
      const size = Math.min(Math.max(Math.min(rect.width, rect.height) * 1.15, 36), 88);

      const isSelectedDark =
        btn.classList.contains('bg-[#141527]') ||
        btn.classList.contains('bg-saffron') ||
        btn.classList.contains('bg-danger') ||
        btn.getAttribute('aria-selected') === 'true';

      const accent = isSelectedDark
        ? 'rgba(255, 255, 255, 0.36)'
        : 'rgba(255, 107, 0, 0.24)';

      const id = nextIdRef.current++;
      const dot: RippleDot = { id, x: e.clientX, y: e.clientY, size, accent };

      setRipples((prev) => [...prev.slice(-(MAX_RIPPLES - 1)), dot]);

      const t = window.setTimeout(() => {
        timers.delete(id);
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, RIPPLE_DURATION_MS);
      timers.set(id, t);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  if (ripples.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className="animate-click-ripple fixed rounded-full"
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
            background: `radial-gradient(circle, ${r.accent} 0%, transparent 72%)`,
            border: `1.5px solid ${r.accent}`,
          }}
        />
      ))}
    </div>
  );
};
