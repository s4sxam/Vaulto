import React, { useEffect, useState } from 'react';
import {
  AtSign,
  Check,
  CheckCircle2,
  Crown,
  Download,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAnimatedNumber, useInView } from '../../hooks/useScrollReveal';
import { formatRupees } from '../../utils/formatters';

/* ── 1. Animated Family Member Breakdown Demo ────────────────────────────── */
export const MemberSplitDemo: React.FC = () => {
  const [ref, visible] = useInView<HTMLDivElement>(0.25);
  const members = [
    { name: 'Priya', handle: '@priya_k', spent: 16200, pct: 44, color: '#3A86FF' },
    { name: 'Aarav', handle: '@aarav_07', spent: 12450, pct: 34, color: '#FF6B00' },
    { name: 'You', handle: '@tanay_g', spent: 7900, pct: 22, color: '#1B8A4E' },
  ];

  return (
    <div ref={ref} className="mt-4 flex flex-col gap-3">
      {members.map((m, idx) => (
        <div key={m.name} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-text-primary">
              {m.name}{' '}
              <span className="font-medium text-text-secondary">{m.handle}</span>
            </span>
            <span className="font-extrabold tabular-nums text-text-primary">
              {formatRupees(m.spent)}{' '}
              <span className="font-semibold text-text-secondary">({m.pct}%)</span>
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-variant">
            <div
              className="h-full rounded-full transition-all duration-900 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: visible ? `${Math.min(m.pct * 1.9, 100)}%` : '0%',
                transitionDelay: `${idx * 120}ms`,
                backgroundColor: m.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

/* ── 2. Pure SVG Animated Spend & Wealth Path Demo ───────────────────────── */
export const BurnPaceSparkDemo: React.FC = () => {
  const [ref, visible] = useInView<HTMLDivElement>(0.25);
  const projected = useAnimatedNumber(18450, visible, 1000);

  return (
    <div ref={ref} className="mt-4 flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs font-semibold text-text-secondary">
            Safe Daily Pace
          </p>
          <p className="text-xl font-extrabold tabular-nums text-text-primary">
            {formatRupees(1240)}
            <span className="text-xs font-medium text-text-secondary"> / day</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-text-secondary">
            Est. Month Saved
          </p>
          <p className="text-sm font-extrabold tabular-nums text-deep-green">
            +{formatRupees(projected)}
          </p>
        </div>
      </div>

      <div className="relative h-24 w-full overflow-hidden rounded-2xl border border-divider/70 bg-surface/60 px-2 pt-3 pb-1">
        <svg viewBox="0 0 300 84" className="h-full w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="landing-pace-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B8A4E" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1B8A4E" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          {/* Ideal dashed baseline */}
          <line
            x1="8"
            y1="68"
            x2="292"
            y2="20"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
          {/* Area fill */}
          <path
            d="M8 72 C 55 66, 85 52, 130 48 C 175 44, 215 28, 292 14 L 292 84 L 8 84 Z"
            fill="url(#landing-pace-fill)"
            className={`transition-opacity duration-700 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          />
          {/* Drawn curved stroke */}
          <path
            d="M8 72 C 55 66, 85 52, 130 48 C 175 44, 215 28, 292 14"
            fill="none"
            stroke="#1B8A4E"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="340"
            strokeDashoffset={visible ? 0 : 340}
            className="transition-[stroke-dashoffset] duration-1200 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
          <circle
            cx="292"
            cy="14"
            r="4.5"
            fill="#1B8A4E"
            className={`transition-transform duration-500 delay-700 ${
              visible ? 'scale-100' : 'scale-0'
            }`}
          />
        </svg>
      </div>
    </div>
  );
};

/* ── 3. Step 01 Simulation: Profile & Unique Username Claim ──────────────── */
export const UsernameSetupDemo: React.FC = () => {
  const [ref, visible] = useInView<HTMLDivElement>(0.25);
  const fullHandle = 'aarav_home';
  const [typedLen, setTypedLen] = useState(0);

  useEffect(() => {
    if (!visible) return;
    if (typedLen >= fullHandle.length) return;
    const timer = window.setTimeout(() => {
      setTypedLen((n) => n + 1);
    }, 85);
    return () => window.clearTimeout(timer);
  }, [visible, typedLen]);

  const done = typedLen >= fullHandle.length;

  return (
    <div
      ref={ref}
      className="glass-panel-subtle flex flex-col gap-3 rounded-2xl p-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-saffron-container text-lg shadow-xs">
            👨
          </span>
          <div>
            <p className="text-xs font-bold text-text-primary">Aarav Sharma</p>
            <p className="text-[11px] text-text-secondary">
              Custom photo or avatar ready
            </p>
          </div>
        </div>
        <span className="font-mono text-[10px] text-text-secondary">
          ID · usr_9k4m
        </span>
      </div>

      <div
        className={`flex h-10 items-center justify-between rounded-xl border bg-card-bg px-3 transition-colors duration-300 ${
          done ? 'border-deep-green/60' : 'border-divider'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
          <AtSign size={13} className="text-text-secondary" />
          <span className="font-mono">{fullHandle.slice(0, typedLen)}</span>
          {!done && (
            <span className="h-4 w-0.5 animate-pulse bg-saffron" aria-hidden="true" />
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-bold text-deep-green transition-all duration-300 ${
            done ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
          }`}
        >
          <CheckCircle2 size={14} />
          <span>Unique &amp; yours</span>
        </span>
      </div>
    </div>
  );
};

/* ── 4. Step 02 Simulation: Interactive Admin Approval Gate ──────────────── */
export const AdminApprovalDemo: React.FC = () => {
  const [ref, visible] = useInView<HTMLDivElement>(0.25);
  const [approved, setApproved] = useState(false);
  const [manual, setManual] = useState(false);

  // Auto-demonstrate once smoothly unless user interacted manually
  useEffect(() => {
    if (!visible || manual) return;
    const t = window.setTimeout(() => setApproved(true), 1600);
    return () => window.clearTimeout(t);
  }, [visible, manual]);

  return (
    <div
      ref={ref}
      className="glass-panel-subtle flex flex-col gap-2.5 rounded-2xl p-4"
    >
      <div className="flex items-center justify-between text-[11px] font-bold text-text-secondary">
        <span className="inline-flex items-center gap-1 text-saffron-dark dark:text-saffron-light">
          <Crown size={12} />
          Admin Guardrail
        </span>
        <span>
          {approved ? '2 Members Active' : '1 Pending Request'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl border border-divider bg-card-bg px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-family-blue/14 text-family-blue">
            <UserCheck size={14} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-text-primary">
              Priya Nair <span className="font-normal text-text-secondary">@priya_k</span>
            </p>
            <p className="text-[10px] text-text-secondary">
              {approved ? 'Approved by Admin · Synced' : 'Requested to join Guha Family'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setManual(true);
            setApproved((prev) => !prev);
          }}
          className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition-all active:scale-95 ${
            approved
              ? 'bg-deep-green/14 text-deep-green hover:bg-deep-green/22'
              : 'bg-deep-green text-white shadow-xs hover:bg-[#15703e]'
          }`}
        >
          {approved ? (
            <>
              <RotateCcw size={11} />
              <span>Replay</span>
            </>
          ) : (
            <>
              <Check size={12} />
              <span>Approve</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

/* ── 5. Step 03 Simulation: Live Expense Sync & Instant Update ───────────── */
export const RealtimeSyncDemo: React.FC = () => {
  const [ref, visible] = useInView<HTMLDivElement>(0.25);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(() => setAdded(true), 1200);
    return () => window.clearTimeout(t);
  }, [visible]);

  const spent = added ? 2490 : 1850;
  const pct = Math.min(Math.round((spent / 5000) * 100), 100);

  return (
    <div
      ref={ref}
      className="glass-panel-subtle flex flex-col gap-2.5 rounded-2xl p-4"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-text-primary">Household Groceries</span>
        <button
          type="button"
          onClick={() => setAdded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-family-blue/12 px-2 py-1 text-[11px] font-bold text-family-blue transition-transform active:scale-95"
        >
          <Plus size={11} />
          <span>{added ? 'Reset ₹640' : 'Log ₹640'}</span>
        </button>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-variant">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#3A86FF] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: visible ? `${pct}%` : '0%' }}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums text-text-secondary">
        <span>{formatRupees(spent)} spent</span>
        <span>{formatRupees(5000 - spent)} left</span>
      </div>
    </div>
  );
};

/* ── 6. Pure-Code Security & Privacy Boundary Visualizer ─────────────────── */
export const SecurityArchitectureDiagram: React.FC = () => {
  const [ref, visible] = useInView<HTMLDivElement>(0.2);

  const pillars = [
    {
      Icon: KeyRound,
      title: 'Google OAuth Only',
      detail: 'No Vaulto password to leak. Verified via Firebase Auth.',
      color: '#FF6B00',
    },
    {
      Icon: Lock,
      title: 'Private Personal Space',
      detail: 'Personal expenses & income are strictly owner-read in Firestore.',
      color: '#8B2FC9',
    },
    {
      Icon: ShieldCheck,
      title: 'Admin-Gated Families',
      detail: 'No open join-by-code. Only Admins approve or add members.',
      color: '#3A86FF',
    },
    {
      Icon: Download,
      title: 'Full JSON Ownership',
      detail: 'Export your complete ledger anytime or import CSV/JSON.',
      color: '#1B8A4E',
    },
  ];

  return (
    <div
      ref={ref}
      className="glass-panel relative overflow-hidden rounded-[26px] p-6 sm:p-7"
    >
      {/* Pure SVG animated boundary pulse diagram */}
      <div className="mb-6 flex flex-col items-center justify-between gap-4 border-b border-divider pb-5 sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-deep-green/14 text-deep-green">
            <ShieldCheck size={24} strokeWidth={2.2} />
            {visible && (
              <span className="animate-pulse-ring absolute inset-0 rounded-2xl bg-deep-green/30" />
            )}
          </div>
          <div>
            <h3 className="text-base font-extrabold text-text-primary">
              Zero Bank Passwords · Strictly Scoped Rules
            </h3>
            <p className="text-xs text-text-secondary">
              Your email stays private—family members only see your chosen name, @username, and avatar.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-deep-green">
          <Users size={14} />
          <span>Rule-Enforced Isolation</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {pillars.map(({ Icon, title, detail, color }, i) => (
          <div
            key={title}
            className={`glass-panel-subtle flex items-start gap-3 rounded-2xl p-4 transition-all duration-600 ${
              visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
            }`}
            style={{ transitionDelay: `${i * 90}ms` }}
          >
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${color}1A`, color }}
              aria-hidden="true"
            >
              <Icon size={17} strokeWidth={2.2} />
            </span>
            <div>
              <h4 className="text-sm font-bold text-text-primary">{title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                {detail}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
