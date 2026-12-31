import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  CalendarClock,
  Loader2,
  Lock,
  PieChart,
  Users,
} from 'lucide-react';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { GoogleLogo, VaultoLogo } from '../components/VaultoLogo';
import {
  AdminApprovalDemo,
  BurnPaceSparkDemo,
  MemberSplitDemo,
  RealtimeSyncDemo,
  SecurityArchitectureDiagram,
  UsernameSetupDemo,
} from '../components/landing/LandingMotionDemos';
import { LiveHeroStage } from '../components/landing/LiveHeroStage';
import { useVaulto } from '../context/VaultoContext';
import { GoogleSignInOutcome } from '../data/authRepository';
import { useInView, useScrollProgress } from '../hooks/useScrollReveal';

interface LoginScreenProps {
  onSignIn: () => Promise<GoogleSignInOutcome>;
}

const RevealBlock: React.FC<{
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}> = ({ children, className = '', delayMs = 0 }) => {
  const [ref, visible] = useInView<HTMLDivElement>(0.14);
  return (
    <div
      ref={ref}
      className={`reveal-base ${visible ? 'is-visible' : ''} ${className}`}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSignIn }) => {
  const { darkMode, toggleDarkMode } = useVaulto();
  const scrollProgress = useScrollProgress();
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

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="bg-glass-mesh relative min-h-screen overflow-x-hidden text-text-primary">
      {/* Hairline Scroll Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 right-0 left-0 z-50 h-[3px] origin-left bg-gradient-to-r from-saffron via-family-blue to-deep-green transition-transform duration-75"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />

      {/* Sticky 3-Zone Top Bar */}
      <header className="glass-bar sticky top-0 z-40 border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-8 px-5 py-3 sm:px-8">
          {/* Zone 1: Single Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <VaultoLogo size={30} />
            <span className="text-lg font-extrabold tracking-tight text-text-primary">
              Vaulto
            </span>
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Landing sections"
            className="hidden items-center gap-6 text-sm font-semibold text-text-secondary md:flex"
          >
            <button
              type="button"
              onClick={() => scrollToSection('what-we-do')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-text-primary"
            >
              What It Does
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-text-primary"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-trust-us')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-text-primary"
            >
              Why Trust Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('get-started')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-text-primary"
            >
              Get Started
            </button>
          </nav>

          {/* Zone 3: Theme Switch + Primary Action */}
          <div className="flex shrink-0 items-center gap-3">
            <ThemeSwitch
              size="sm"
              darkMode={darkMode}
              onToggle={toggleDarkMode}
            />
            <button
              type="button"
              onClick={() => scrollToSection('get-started')}
              className="h-9 shrink-0 rounded-xl bg-[#141527] px-4 text-xs font-bold text-white whitespace-nowrap transition-all hover:bg-saffron active:scale-95 dark:bg-saffron dark:hover:bg-saffron-light"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ── HERO: Live Animated Intro Experience ─────────────────────────── */}
        <section className="relative mx-auto flex w-full max-w-6xl flex-col justify-center px-5 pt-10 pb-16 sm:px-8 lg:min-h-[calc(100vh-64px)] lg:pt-12 lg:pb-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Proposition */}
            <div className="animate-rise-in flex flex-col items-start lg:col-span-6">
              <p className="text-xs font-bold tracking-wide text-saffron">
                Family &amp; Personal Finance Ledger
              </p>

              <h1
                className="mt-3 font-extrabold tracking-tight text-balance text-text-primary leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.3vw, 3.65rem)' }}
              >
                Shared household budgets, private pocket money.
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
                Track every household rupee together in real time, see who spent how much, and keep your personal income, bills, and savings completely private in one calm workspace.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  disabled={isLoading}
                  className="inline-flex h-12 items-center gap-2.5 rounded-2xl border border-divider bg-card-bg px-6 text-sm font-bold text-text-primary shadow-[0_10px_28px_-8px_rgba(20,21,39,0.16)] transition-all hover:-translate-y-0.5 hover:border-saffron/45 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-saffron disabled:opacity-70"
                >
                  {isLoading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-saffron" />
                  ) : (
                    <GoogleLogo size={18} />
                  )}
                  <span>Continue with Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('what-we-do')}
                  className="inline-flex h-12 items-center gap-2 rounded-2xl px-5 text-sm font-bold text-text-secondary transition-colors hover:bg-surface-variant hover:text-text-primary"
                >
                  <span>See how it works</span>
                  <ArrowDown size={15} className="animate-scroll-bob" />
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-danger/25 bg-danger-bg px-4 py-2.5 text-xs font-semibold text-danger"
                >
                  {error}
                </div>
              )}

              {/* Quiet unboxed metadata line */}
              <p className="mt-6 text-xs font-medium text-text-secondary">
                Google Sign-In <span aria-hidden="true">·</span> Admin-Approved Families <span aria-hidden="true">·</span> No Bank Passwords Needed
              </p>
            </div>

            {/* Right Interactive Live Device Stage */}
            <div className="animate-rise-in stagger-2 lg:col-span-6">
              <LiveHeroStage />
            </div>
          </div>
        </section>

        {/* ── SECTION 01: What Vaulto Does ─────────────────────────────────── */}
        <section
          id="what-we-do"
          className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 lg:py-24"
        >
          <RevealBlock className="max-w-2xl">
            <p className="text-xs font-bold tracking-wide text-family-blue">
              What Vaulto Does
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-balance text-text-primary sm:text-4xl">
              Two clear financial spaces designed for real households.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              Most budget apps force you to mix shared family groceries with private gifts or personal savings. Vaulto separates them cleanly with one tap.
            </p>
          </RevealBlock>

          {/* Asymmetric Bento Capabilities Grid */}
          <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* 01: Isolated Family & Personal Spaces */}
            <RevealBlock className="glass-panel card-lift flex flex-col justify-between rounded-[26px] p-6 lg:col-span-7 sm:p-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-family-blue">
                    01. Dual Ledger Architecture
                  </span>
                  <Users size={18} className="text-family-blue" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-text-primary">
                  Family transparency without giving up personal privacy
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Switch smoothly between your shared Family budget and your Personal space. Family expenses sync live across approved members, while your personal entries remain invisible to everyone else.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="glass-panel-subtle rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-family-blue">
                    <Users size={14} />
                    <span>Family Space</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                    Shared monthly ceiling, pooled household expenses, and admin member controls.
                  </p>
                </div>
                <div className="glass-panel-subtle rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-personal-purple">
                    <Lock size={14} />
                    <span>Personal Space</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                    Owner-only ledger for pocket money, personal salary, and private wishlists.
                  </p>
                </div>
              </div>
            </RevealBlock>

            {/* 02: Who Spent How Much */}
            <RevealBlock
              delayMs={90}
              className="glass-panel card-lift flex flex-col justify-between rounded-[26px] p-6 lg:col-span-5 sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-saffron">
                    02. Member Contribution Clarity
                  </span>
                  <PieChart size={18} className="text-saffron" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-text-primary">
                  See who spent how much instantly
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Tap any family member in the Family tab to filter their shared expenses and spot category patterns cleanly.
                </p>
              </div>
              <MemberSplitDemo />
            </RevealBlock>

            {/* 03: Smart Daily Pace & Savings Trajectory */}
            <RevealBlock
              delayMs={120}
              className="glass-panel card-lift flex flex-col justify-between rounded-[26px] p-6 lg:col-span-5 sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-deep-green">
                    03. Live Burn Pace &amp; Cashflow
                  </span>
                  <CalendarClock size={18} className="text-deep-green" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-text-primary">
                  Know your safe daily spend before month-end
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Track income against expenses, carry forward unused rollover balance, and catch due bills before late fees hit.
                </p>
              </div>
              <BurnPaceSparkDemo />
            </RevealBlock>

            {/* 04: Built-in Finance Suite */}
            <RevealBlock
              delayMs={180}
              className="glass-panel card-lift flex flex-col justify-between rounded-[26px] p-6 lg:col-span-7 sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-personal-purple">
                    04. Everyday Financial Tools
                  </span>
                  <Calculator size={18} className="text-personal-purple" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-text-primary">
                  Calculators, split bills, and wishlists built right in
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Model SIP and FD maturity, plan loan prepayments, estimate annual tax, track shared group splits, and fund future purchases step by step—without juggling five different apps.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { title: 'Bill Reminders', sub: 'Due-day radar & one-tap log' },
                  { title: 'Split History', sub: 'Track who settled their share' },
                  { title: 'SIP, FD & EMI', sub: 'Interactive projection sliders' },
                ].map((tool) => (
                  <div
                    key={tool.title}
                    className="glass-panel-subtle rounded-2xl p-3.5"
                  >
                    <p className="text-xs font-bold text-text-primary">
                      {tool.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-text-secondary">
                      {tool.sub}
                    </p>
                  </div>
                ))}
              </div>
            </RevealBlock>
          </div>
        </section>

        {/* ── SECTION 02: How It Works ─────────────────────────────────────── */}
        <section
          id="how-it-works"
          className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 lg:py-24"
        >
          <RevealBlock className="max-w-2xl">
            <p className="text-xs font-bold tracking-wide text-saffron">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-balance text-text-primary sm:text-4xl">
              From sign-in to a synced household in under two minutes.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              Every member gets a unique identity, every family is protected by an Admin gate, and updates stream live across all devices.
            </p>
          </RevealBlock>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Step 1 */}
            <RevealBlock className="glass-panel flex flex-col justify-between gap-5 rounded-[26px] p-6">
              <div>
                <span className="text-xs font-extrabold tabular-nums text-saffron">
                  01. Personalize Identity
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-text-primary">
                  Pick your name, photo &amp; unique @username
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  Claim a one-of-a-kind username nobody else can take, upload your own profile photo or choose an avatar, and get your permanent User ID.
                </p>
              </div>
              <UsernameSetupDemo />
            </RevealBlock>

            {/* Step 2 */}
            <RevealBlock
              delayMs={110}
              className="glass-panel flex flex-col justify-between gap-5 rounded-[26px] p-6"
            >
              <div>
                <span className="text-xs font-extrabold tabular-nums text-family-blue">
                  02. Admin-Approved Group
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-text-primary">
                  Create a family or request Admin approval
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  The creator starts as Admin and can add members by @username or User ID, approve requests, promote co-admins, or transfer the Admin role anytime.
                </p>
              </div>
              <AdminApprovalDemo />
            </RevealBlock>

            {/* Step 3 */}
            <RevealBlock
              delayMs={220}
              className="glass-panel flex flex-col justify-between gap-5 rounded-[26px] p-6"
            >
              <div>
                <span className="text-xs font-extrabold tabular-nums text-deep-green">
                  03. Track Live Together
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-text-primary">
                  Log expenses &amp; watch budgets adjust instantly
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  Log an expense in seconds with payment method tags (UPI, Card, Cash, Bank). Sign out and back in anytime—your family membership stays remembered.
                </p>
              </div>
              <RealtimeSyncDemo />
            </RevealBlock>
          </div>
        </section>

        {/* ── SECTION 03: Why Trust Vaulto ─────────────────────────────────── */}
        <section
          id="why-trust-us"
          className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 lg:py-24"
        >
          <RevealBlock className="mb-8 max-w-2xl">
            <p className="text-xs font-bold tracking-wide text-deep-green">
              Why Trust Vaulto
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-balance text-text-primary sm:text-4xl">
              Built around privacy boundaries, not invasive bank scraping.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              Vaulto never asks for banking credentials, card numbers, or SMS access. Every document read and write is strictly enforced by database security rules.
            </p>
          </RevealBlock>

          <RevealBlock delayMs={80}>
            <SecurityArchitectureDiagram />
          </RevealBlock>
        </section>

        {/* ── CLOSING CTA: Conversational Note + Google Sign-In ────────────── */}
        <section
          id="get-started"
          className="mx-auto w-full max-w-4xl scroll-mt-20 px-5 pt-8 pb-20 sm:px-8 lg:pb-28"
        >
          <RevealBlock className="glass-panel relative overflow-hidden rounded-[32px] p-8 text-center shadow-[0_24px_70px_-18px_rgba(20,21,39,0.16)] sm:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 left-1/2 h-64 w-[28rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,107,0,0.18)_0%,transparent_68%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-80 rounded-full bg-[radial-gradient(circle,rgba(58,134,255,0.16)_0%,transparent_68%)]"
            />

            <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center">
              <VaultoLogo size={44} />

              <p className="mt-5 text-sm font-bold text-saffron">
                So, what do you think?
              </p>

              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-balance text-text-primary sm:text-4xl">
                Ready to bring calm clarity to your family budget?
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
                Sign in with your Google account in one tap, claim your unique username, and start organizing shared household and personal finances right away.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-5 w-full max-w-sm rounded-xl border border-danger/20 bg-danger-bg px-4 py-2.5 text-xs font-semibold text-danger"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={isLoading}
                className="mt-7 inline-flex h-13 w-full max-w-xs items-center justify-center gap-3 rounded-2xl border border-divider bg-white px-6 text-sm font-bold text-[#141527] shadow-[0_12px_30px_-8px_rgba(20,21,39,0.2)] transition-all hover:-translate-y-0.5 hover:border-saffron/50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron disabled:opacity-70"
              >
                {isLoading ? (
                  <Loader2
                    className="h-5 w-5 animate-spin text-saffron"
                    aria-label="Signing in"
                  />
                ) : (
                  <>
                    <GoogleLogo size={19} />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-text-secondary">
                <Lock size={12} aria-hidden="true" />
                <span>
                  Protected by Firebase Authentication <span aria-hidden="true">·</span> Export your full JSON ledger anytime
                </span>
              </p>
            </div>
          </RevealBlock>
        </section>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="border-t border-divider/70">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-text-secondary sm:px-8">
          <div className="flex items-center gap-2">
            <VaultoLogo size={20} />
            <span className="font-bold text-text-primary">Vaulto</span>
            <span aria-hidden="true">·</span>
            <span>Family &amp; Personal Budget Ledger</span>
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1 font-semibold text-text-secondary transition-colors hover:text-text-primary"
          >
            <span>Back to top</span>
            <ArrowUp size={12} />
          </button>
        </div>
      </footer>
    </div>
  );
};
