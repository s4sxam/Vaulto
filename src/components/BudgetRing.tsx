import React, { useEffect, useState } from 'react';

interface BudgetRingProps {
  /** Progress ratio between 0 and 1 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export const BudgetRing: React.FC<BudgetRingProps> = ({
  progress,
  size = 68,
  strokeWidth = 6,
  label,
}) => {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const [mountedRatio, setMountedRatio] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setMountedRatio(clamped);
      return undefined;
    }
    const raf = window.requestAnimationFrame(() => {
      setMountedRatio(clamped);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [clamped]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - mountedRatio);
  const pct = Math.round(clamped * 100);
  const highUsage = clamped >= 0.9;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label ?? `${pct}% of budget used`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={`-rotate-90 ${highUsage ? 'drop-shadow-[0_0_8px_rgba(255,255,255,0.45)]' : ''}`}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.24)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-[780ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-xs font-extrabold tabular-nums text-white">
        {pct}%
      </span>
    </div>
  );
};
