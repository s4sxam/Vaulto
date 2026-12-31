import React, { useEffect, useRef, useState } from 'react';
import { formatRupees } from '../utils/formatters';

interface AnimatedNumberProps {
  value: number;
  formatter?: (n: number) => string;
  duration?: number;
  className?: string;
}

/**
 * Smooth GPU-friendly odometer count-up/down using requestAnimationFrame.
 * Respects prefers-reduced-motion by snapping instantly.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter = formatRupees,
  duration = 560,
  className = '',
}) => {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const fromRef = useRef<number>(safeTarget);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || Math.abs(safeTarget - fromRef.current) < 0.01) {
      fromRef.current = safeTarget;
      setDisplay(safeTarget);
      return undefined;
    }

    const startValue = fromRef.current;
    const delta = safeTarget - startValue;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Butter ease-out quintic deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const next = startValue + delta * eased;
      fromRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        fromRef.current = safeTarget;
        setDisplay(safeTarget);
        rafRef.current = null;
      }
    };

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeTarget, duration]);

  return <span className={className}>{formatter(display)}</span>;
};
