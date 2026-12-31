import React from 'react';

interface SparkleBurstProps {
  /** Increment or change this key whenever you want to replay the sparkle burst */
  triggerKey: number;
  className?: string;
}

const SPARKS = [
  { tx: '-34px', ty: '-28px', color: '#FF6B00', delay: '0ms', size: 6 },
  { tx: '32px', ty: '-30px', color: '#34D399', delay: '30ms', size: 7 },
  { tx: '0px', ty: '-40px', color: '#FBBF24', delay: '15ms', size: 6 },
  { tx: '-42px', ty: '4px', color: '#3A86FF', delay: '50ms', size: 5 },
  { tx: '42px', ty: '6px', color: '#EC4899', delay: '45ms', size: 5 },
  { tx: '-20px', ty: '26px', color: '#34D399', delay: '70ms', size: 5 },
  { tx: '22px', ty: '24px', color: '#FF8C3A', delay: '60ms', size: 6 },
  { tx: '-16px', ty: '-36px', color: '#A78BFA', delay: '25ms', size: 4 },
  { tx: '18px', ty: '-34px', color: '#34D399', delay: '40ms', size: 4 },
  { tx: '0px', ty: '30px', color: '#FBBF24', delay: '80ms', size: 5 },
];

/**
 * Lightweight pure-CSS GPU sparkle burst for goal completions and settlements.
 */
export const SparkleBurst: React.FC<SparkleBurstProps> = ({
  triggerKey,
  className = '',
}) => {
  if (triggerKey <= 0) return null;

  return (
    <span
      key={triggerKey}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible ${className}`}
    >
      {SPARKS.map((s, idx) => (
        <span
          key={idx}
          className="sparkle-dot absolute rounded-full"
          style={
            {
              width: s.size,
              height: s.size,
              backgroundColor: s.color,
              boxShadow: `0 0 8px ${s.color}`,
              animationDelay: s.delay,
              '--spark-tx': s.tx,
              '--spark-ty': s.ty,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
};
