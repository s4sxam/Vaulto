import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { VaultoLogo } from './VaultoLogo';

export type LoadingPhase = 'auth' | 'family' | 'boot';

interface VaultoSplashLoaderProps {
  phase?: LoadingPhase;
}

const PHASE_COPY: Record<LoadingPhase, string> = {
  auth: 'Checking your account…',
  family: 'Syncing your household ledger…',
  boot: 'Opening Vaulto…',
};

const SLOW_THRESHOLD_MS = 5000;

/**
 * Full-screen branded splash screen shown during initial auth / family hydration.
 * Includes a slow-network safeguard so users are never stranded on a spinner.
 */
export const VaultoSplashLoader: React.FC<VaultoSplashLoaderProps> = ({
  phase = 'boot',
}) => {
  const [showSlowHint, setShowSlowHint] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSlowHint(true), SLOW_THRESHOLD_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="bg-glass-mesh relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6"
    >
      {/* Ambient radial light blooms behind the splash mark */}
      <div
        aria-hidden="true"
        className="animate-float-orb pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(255,107,0,0.18)_0%,transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="animate-float-orb pointer-events-none absolute -right-24 -bottom-24 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(58,134,255,0.16)_0%,transparent_68%)]"
        style={{ animationDelay: '-4s' }}
      />

      <div className="animate-rise-in relative z-10 flex w-full max-w-xs flex-col items-center text-center">
        {/* Emblem with concentric breathing rings */}
        <div className="relative mb-6 flex h-24 w-24 items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-splash-ring absolute inset-0 rounded-[28px] border border-saffron/35"
          />
          <span
            aria-hidden="true"
            className="animate-splash-ring absolute inset-2 rounded-[24px] border border-saffron/25"
            style={{ animationDelay: '0.65s' }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-3 rounded-[22px] bg-[radial-gradient(circle,rgba(255,107,0,0.28)_0%,transparent_72%)] blur-md"
          />
          <div className="animate-splash-logo-float relative rounded-[20px] p-1 shadow-[0_18px_40px_-10px_rgba(255,107,0,0.42)] ring-1 ring-white/40 dark:ring-white/15">
            <VaultoLogo size={64} />
          </div>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-text-primary">
          Vaulto
        </h1>
        <p
          key={phase}
          className="animate-fade-in mt-1.5 text-sm font-medium text-text-secondary"
        >
          {PHASE_COPY[phase]}
        </p>

        {/* Sleek indeterminate progress bar (compositor-only translate3d) */}
        <div
          aria-hidden="true"
          className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-text-primary/10 dark:bg-white/12"
        >
          <div className="animate-splash-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#FF6B00] via-[#FF9A4D] to-[#3A86FF]" />
        </div>

        {/* Helpful recovery affordance if connection is slow */}
        {showSlowHint && (
          <div className="animate-rise-in mt-7 flex flex-col items-center gap-2.5">
            <p className="text-xs text-text-secondary">
              Taking longer than usual. Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="tactile-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-surface px-4 py-2 text-xs font-semibold text-text-primary ring-1 ring-divider hover:bg-surface-variant focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              <RefreshCw size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Reload</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Geometry-matched skeleton screen used for lazy route Suspense transitions.
 */
export const ScreenSkeletonFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading screen"
    className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 pt-5 pb-28 sm:px-6"
  >
    {/* Top bar skeleton */}
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
        <div className="skeleton-shimmer h-5 w-28 rounded-lg" />
      </div>
      <div className="flex items-center gap-2">
        <div className="skeleton-shimmer h-9 w-20 rounded-xl" />
        <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
      </div>
    </div>

    {/* Hero budget card skeleton */}
    <div className="glass-panel rounded-[26px] p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="skeleton-shimmer h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <div className="skeleton-shimmer h-4 w-32 rounded-md" />
            <div className="skeleton-shimmer h-3 w-20 rounded-md" />
          </div>
        </div>
        <div className="skeleton-shimmer h-7 w-24 rounded-xl" />
      </div>
      <div className="mt-7 flex items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="skeleton-shimmer h-9 w-44 rounded-lg" />
          <div className="skeleton-shimmer h-3.5 w-36 rounded-md" />
        </div>
        <div className="skeleton-shimmer h-[72px] w-[72px] rounded-full" />
      </div>
      <div className="skeleton-shimmer mt-6 h-1.5 w-full rounded-full" />
    </div>

    {/* Compact stat pair skeleton */}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className={`glass-panel flex items-center gap-3 rounded-2xl p-3.5 ${
            idx >= 2 ? 'hidden sm:flex' : ''
          }`}
        >
          <div className="skeleton-shimmer h-10 w-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="skeleton-shimmer h-4 w-16 rounded-md" />
            <div className="skeleton-shimmer h-3 w-12 rounded-md" />
          </div>
        </div>
      ))}
    </div>

    {/* Ledger list skeleton */}
    <div className="space-y-2.5">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="glass-panel flex items-center gap-3.5 rounded-2xl p-3.5"
        >
          <div className="skeleton-shimmer h-11 w-11 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="skeleton-shimmer h-3.5 w-32 rounded-md" />
            <div className="skeleton-shimmer h-3 w-48 max-w-[70%] rounded-md" />
          </div>
          <div className="skeleton-shimmer h-4 w-16 shrink-0 rounded-md" />
        </div>
      ))}
    </div>
  </div>
);
