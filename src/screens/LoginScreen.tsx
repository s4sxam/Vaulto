import React, { useState } from 'react';
import { BarChart3, Cloud, Loader2, Lock, Users } from 'lucide-react';
import { GoogleLogo, VaultoLogo } from '../components/VaultoLogo';
import { GoogleSignInOutcome } from '../data/authRepository';

interface LoginScreenProps {
  onSignIn: () => Promise<GoogleSignInOutcome>;
}

const FEATURES = [
  {
    Icon: Users,
    title: 'Shared Family Space',
    desc: 'Pool a household budget with real-time member updates.',
    color: '#3A86FF',
  },
  {
    Icon: Lock,
    title: 'Private Personal Space',
    desc: 'Keep pocket money and individual goals completely private.',
    color: '#9C27B0',
  },
  {
    Icon: BarChart3,
    title: 'Interactive Analytics',
    desc: 'Daily spend pace, burn projections, and category rings.',
    color: '#FF6B00',
  },
  {
    Icon: Cloud,
    title: 'Cloud Synced',
    desc: 'Always up to date across every device you sign in on.',
    color: '#1B8A4E',
  },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSignIn }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    const outcome = await onSignIn();
    setIsLoading(false);
    if (outcome.status === 'error') {
      setError(outcome.message);
    }
  };

  return (
    <main className="bg-canvas-dots flex min-h-screen items-center justify-center bg-cream px-5 py-10">
      <div className="grid w-full max-w-4xl grid-cols-1 items-stretch overflow-hidden rounded-[28px] border border-divider bg-card-bg shadow-[0_24px_60px_rgba(26,26,46,0.08)] md:grid-cols-[1.08fr_0.92fr]">
        {/* Left showcase panel */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#161729] p-8 text-white sm:p-10">
          <div
            aria-hidden="true"
            className="bg-card-grid pointer-events-none absolute inset-0 opacity-60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-saffron/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-family-blue/20 blur-3xl"
          />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <VaultoLogo size={38} />
              <span className="text-xl font-extrabold tracking-tight text-white">
                Vaulto
              </span>
            </div>

            <h1 className="mt-8 text-3xl font-extrabold tracking-tight leading-tight text-balance sm:text-4xl">
              Family &amp; personal finance, clarified.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70 sm:text-base">
              Track shared household expenses together while keeping private budgets neatly separated — synced in real time.
            </p>
          </div>

          <div className="relative z-10 mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FEATURES.map(({ Icon, title, desc, color }) => (
              <div key={title} className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-white/10"
                  style={{ backgroundColor: `${color}26`, color }}
                  aria-hidden="true"
                >
                  <Icon size={17} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/60">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right sign-in panel */}
        <section className="flex flex-col justify-center bg-card-bg p-8 sm:p-10">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-saffron">
              Get Started
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-text-primary">
              Sign in to Vaulto
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              Use your Google account to access your private ledger and join your family group securely.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-danger/20 bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleSignIn}
              disabled={isLoading}
              className="mt-7 flex h-13 w-full items-center justify-center gap-3 rounded-2xl border border-divider bg-white px-5 text-sm font-bold text-text-primary shadow-[0_2px_8px_rgba(26,26,46,0.06)] transition-all hover:border-text-secondary/30 hover:bg-surface active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron disabled:opacity-70"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-saffron" aria-label="Signing in" />
              ) : (
                <>
                  <GoogleLogo size={18} />
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div className="mt-6 flex items-center gap-2 text-xs text-text-secondary">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Protected by Firebase Authentication and scoped rules</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
