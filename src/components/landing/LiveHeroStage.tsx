import React, { useEffect, useState } from 'react';
import { Check, Lock, ShieldCheck, Users } from 'lucide-react';
import { useAnimatedNumber } from '../../hooks/useScrollReveal';
import { formatRupees } from '../../utils/formatters';

interface DemoEntry {
  id: string;
  title: string;
  category: string;
  member: string;
  amount: number;
  time: string;
  accent: string;
}

const FAMILY_ENTRIES: DemoEntry[] = [
  {
    id: 'f1',
    title: 'Organic Basket & Milk',
    category: 'Groceries',
    member: 'Priya',
    amount: 1240,
    time: 'Just now',
    accent: '#1B8A4E',
  },
  {
    id: 'f2',
    title: 'Monthly Electricity Bill',
    category: 'Utilities',
    member: 'Aarav',
    amount: 2180,
    time: '2h ago',
    accent: '#3A86FF',
  },
  {
    id: 'f3',
    title: 'Pharmacy & Vitamins',
    category: 'Health',
    member: 'You',
    amount: 640,
    time: 'Yesterday',
    accent: '#FF6B00',
  },
];

const PERSONAL_ENTRIES: DemoEntry[] = [
  {
    id: 'p1',
    title: 'Specialty Coffee & Croissant',
    category: 'Dining',
    member: 'Private',
    amount: 340,
    time: '18m ago',
    accent: '#8B2FC9',
  },
  {
    id: 'p2',
    title: 'Noise-Canceling Ear Tips',
    category: 'Personal',
    member: 'Private',
    amount: 1490,
    time: 'Yesterday',
    accent: '#FF6B00',
  },
  {
    id: 'p3',
    title: 'Weekend Book Order',
    category: 'Leisure',
    member: 'Private',
    amount: 580,
    time: '3d ago',
    accent: '#1B8A4E',
  },
];

export const LiveHeroStage: React.FC = () => {
  const [space, setSpace] = useState<'family' | 'personal'>('family');
  const [userPaused, setUserPaused] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [feedStep, setFeedStep] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  // Gentle auto-demonstration switching between Family & Personal every 5.5s unless user clicked
  useEffect(() => {
    if (userPaused) return;
    const interval = window.setInterval(() => {
      setSpace((prev) => (prev === 'family' ? 'personal' : 'family'));
    }, 5500);
    return () => window.clearInterval(interval);
  }, [userPaused]);

  // Subtle sequential pulse highlight across ledger rows
  useEffect(() => {
    const timer = window.setInterval(() => {
      setFeedStep((s) => (s + 1) % 3);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  const isFamily = space === 'family';
  const budgetTotal = isFamily ? 65000 : 18000;
  const spentTotal = isFamily ? 36550 : 6240;
  const remainingTarget = budgetTotal - spentTotal;
  const pct = Math.round((spentTotal / budgetTotal) * 100);

  const animatedRemaining = useAnimatedNumber(remainingTarget, mounted, 900);
  const animatedSpent = useAnimatedNumber(spentTotal, mounted, 850);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = mounted
    ? circumference * (1 - pct / 100)
    : circumference;

  const entries = isFamily ? FAMILY_ENTRIES : PERSONAL_ENTRIES;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -ny * 7, y: nx * 9 });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative mx-auto w-full max-w-[460px] select-none"
      style={{ perspective: '1200px' }}
    >
      {/* Ambient ambient halo behind stage */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-6 rounded-[40px] opacity-60 blur-3xl transition-colors duration-700 ${
          isFamily
            ? 'bg-radial from-family-blue/28 via-saffron/15 to-transparent'
            : 'bg-radial from-personal-purple/30 via-saffron/15 to-transparent'
        }`}
      />

      <div
        className="animate-float-stage relative transition-transform duration-300 ease-out"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        }}
      >
        {/* Main Live Device Ledger Shell */}
        <div className="glass-panel relative overflow-hidden rounded-[30px] p-5 shadow-[0_28px_70px_-18px_rgba(20,21,39,0.22)] dark:shadow-[0_28px_80px_-18px_rgba(0,0,0,0.7)] sm:p-6">
          {/* Top Bar inside App Preview */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full transition-colors duration-500 ${
                  isFamily ? 'bg-family-blue' : 'bg-personal-purple'
                }`}
              />
              <span className="text-xs font-bold text-text-primary">
                {isFamily ? 'Guha Household' : 'Private Ledger'}
              </span>
            </div>

            {/* Interactive Space Switcher inside Hero Demo */}
            <div
              role="tablist"
              aria-label="Preview space switcher"
              className="glass-panel-subtle relative grid min-w-[162px] grid-cols-2 rounded-full p-0.5"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-all duration-350 ease-[cubic-bezier(0.34,1.32,0.64,1)] ${
                  isFamily
                    ? 'translate-x-0 bg-family-blue shadow-xs'
                    : 'translate-x-full bg-personal-purple shadow-xs'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={isFamily}
                onClick={() => {
                  setUserPaused(true);
                  setSpace('family');
                }}
                className={`relative z-10 inline-flex h-7 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                  isFamily ? 'text-white' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Users size={11} />
                <span>Family</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isFamily}
                onClick={() => {
                  setUserPaused(true);
                  setSpace('personal');
                }}
                className={`relative z-10 inline-flex h-7 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                  !isFamily ? 'text-white' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Lock size={11} />
                <span>Personal</span>
              </button>
            </div>
          </div>

          {/* Hero Budget Card Inside Stage */}
          <div
            className="relative mt-4 overflow-hidden rounded-[22px] p-5 text-white transition-all duration-500"
            style={{
              background: isFamily
                ? 'linear-gradient(135deg, #1E5CE6 0%, #3A86FF 55%, #5CA4FF 100%)'
                : 'linear-gradient(135deg, #6A1B9A 0%, #8B2FC9 58%, #AB47BC 100%)',
              boxShadow: isFamily
                ? '0 16px 34px -12px rgba(58, 134, 255, 0.5)'
                : '0 16px 34px -12px rgba(139, 47, 201, 0.5)',
            }}
          >
            <div
              aria-hidden="true"
              className="bg-card-grid pointer-events-none absolute inset-0 opacity-45"
            />
            <div className="relative z-10 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold text-white/80">
                  {isFamily ? 'Remaining This Month' : 'Private Pocket Balance'}
                </p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums sm:text-[28px]">
                  {formatRupees(animatedRemaining)}
                </p>
                <p className="mt-1 text-xs font-medium text-white/80 tabular-nums">
                  {formatRupees(animatedSpent)} spent of {formatRupees(budgetTotal)}
                </p>
              </div>

              {/* Animated SVG Radial Budget Ring */}
              <div className="relative flex h-[82px] w-[82px] shrink-0 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    className="transition-[stroke-dashoffset] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                </svg>
                <span className="absolute text-xs font-extrabold tabular-nums text-white">
                  {pct}%
                </span>
              </div>
            </div>

            {/* Member Share Bar (visible in Family mode) / Privacy Guard (Personal) */}
            <div className="relative z-10 mt-4 border-t border-white/18 pt-3">
              {isFamily ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-white/85">
                    <span>Member Split · 3 Active</span>
                    <span className="tabular-nums">Admin Approved</span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/20">
                    <span
                      className="h-full bg-white transition-all duration-700"
                      style={{ width: mounted ? '44%' : '0%' }}
                    />
                    <span
                      className="h-full bg-amber-300 transition-all delay-100 duration-700"
                      style={{ width: mounted ? '34%' : '0%' }}
                    />
                    <span
                      className="h-full bg-emerald-300 transition-all delay-200 duration-700"
                      style={{ width: mounted ? '22%' : '0%' }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-[11px] font-semibold text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={12} />
                    <span>Hidden from family members</span>
                  </span>
                  <span>Encrypted Sync</span>
                </div>
              )}
            </div>
          </div>

          {/* Live Animated Expense Feed */}
          <div className="mt-4 flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold text-text-secondary">
                {isFamily ? 'Live Household Stream' : 'Personal Activity'}
              </span>
              <span className="text-[11px] font-semibold text-text-secondary tabular-nums">
                Updated live
              </span>
            </div>

            {entries.map((entry, idx) => {
              const highlighted = feedStep === idx;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-all duration-400 ${
                    highlighted
                      ? 'border-saffron/35 bg-surface shadow-sm scale-[1.015]'
                      : 'border-divider/80 bg-surface/55'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white"
                      style={{ backgroundColor: entry.accent }}
                      aria-hidden="true"
                    >
                      {entry.category.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-text-primary">
                        {entry.title}
                      </p>
                      <p className="truncate text-[11px] text-text-secondary">
                        {entry.category} · {entry.member} · {entry.time}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums text-text-primary">
                    −{formatRupees(entry.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Admin Approval Micro-Card (Bottom-Left) */}
        <div className="glass-panel absolute -bottom-4 -left-3 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-lg sm:flex">
          <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-deep-green/14 text-deep-green">
            <ShieldCheck size={16} strokeWidth={2.3} />
            <span className="animate-pulse-ring absolute inset-0 rounded-xl bg-deep-green/35" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-text-primary leading-tight">
              Admin Gate Active
            </p>
            <p className="text-[10px] text-text-secondary leading-tight">
              Approval required to join
            </p>
          </div>
          <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-deep-green text-white">
            <Check size={11} strokeWidth={3} />
          </span>
        </div>
      </div>
    </div>
  );
};
