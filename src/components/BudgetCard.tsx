import React, { useRef, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { SpaceType } from '../types/models';
import { formatRupees } from '../utils/formatters';
import { AnimatedNumber } from './AnimatedNumber';
import { AvatarBadge } from './AvatarBadge';
import { BudgetRing } from './BudgetRing';

interface BudgetCardProps {
  spaceType: SpaceType;
  title: string;
  avatarKey?: string;
  photoUrl?: string;
  budget: number;
  spent: number;
  remaining: number;
  rolloverAmount?: number;
  onUpdateBudget?: (amount: number) => Promise<void> | void;
}

export const BudgetCard: React.FC<BudgetCardProps> = ({
  spaceType,
  title,
  avatarKey,
  photoUrl,
  budget,
  spent,
  remaining,
  rolloverAmount = 0,
  onUpdateBudget,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 50, active: false });
  const cardRef = useRef<HTMLElement | null>(null);

  const over = remaining < 0;
  const rawRatio = budget > 0 ? spent / budget : 0;
  const progress = Math.min(Math.max(rawRatio, 0), 1);

  const gradientClass = over
    ? 'bg-gradient-to-br from-[#B71C1C] via-[#D32F2F] to-[#E55858]'
    : spaceType === SpaceType.FAMILY
    ? 'bg-gradient-to-br from-[#161E3A] via-[#1D4ED8] to-[#3A86FF]'
    : 'bg-gradient-to-br from-[#1E142E] via-[#6B21A8] to-[#9C27B0]';

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || editing) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
    const ry = (px - 0.5) * 7;
    const rx = (0.5 - py) * 5.5;
    setTilt({ rx, ry, sx: px * 100, sy: py * 100, active: true });
  };

  const resetTilt = () => {
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, active: false }));
  };

  const openEditor = () => {
    setDraft(budget > 0 ? String(Math.round(budget)) : '');
    setEditing(true);
    resetTilt();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(draft);
    if (!onUpdateBudget || !num || num <= 0) return;
    setSaving(true);
    try {
      await onUpdateBudget(Math.min(num, 10_000_000));
      setEditing(false);
    } catch {
      // Parent handler displays warning toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      className={`relative overflow-hidden rounded-[26px] p-6 text-white shadow-[0_18px_40px_rgba(26,26,46,0.16)] ring-1 ring-white/10 will-change-transform transition-[transform,colors] ${
        tilt.active
          ? 'duration-[90ms] ease-out'
          : 'duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      } ${gradientClass}`}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      aria-label={`${title} budget summary`}
    >
      {/* Subtle architectural grid & ambient sheen */}
      <div
        aria-hidden="true"
        className="bg-card-grid pointer-events-none absolute inset-0 opacity-75"
      />
      {/* Interactive liquid specular light sheen */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          tilt.active ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: `radial-gradient(420px circle at ${tilt.sx}% ${tilt.sy}%, rgba(255,255,255,0.22), transparent 52%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-14 h-52 w-52 rounded-full bg-white/14 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/8 blur-2xl"
      />

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {spaceType === SpaceType.FAMILY ? (
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/16 text-white ring-1 ring-white/25 backdrop-blur-xs"
                aria-hidden="true"
              >
                <span className="text-xl leading-none">👨‍👩‍👧‍👦</span>
              </span>
            ) : (
              <AvatarBadge
                avatarKey={avatarKey}
                photoUrl={photoUrl}
                name={title}
                size="md"
                variant="glass"
              />
            )}
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold leading-snug text-white">
                {title}
              </h2>
              <p className="text-xs font-medium text-white/75">
                {spaceType === SpaceType.FAMILY ? 'Family Budget' : 'Personal Ledger'}
              </p>
            </div>
          </div>

          {onUpdateBudget ? (
            <button
              type="button"
              onClick={openEditor}
              title="Edit monthly budget limit"
              className="tactile-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-white/14 px-3 py-1.5 text-xs font-semibold tabular-nums text-white ring-1 ring-white/20 whitespace-nowrap backdrop-blur-xs hover:bg-white/24 focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className={budget > 0 ? 'privacy-amt' : ''}>
                {budget > 0 ? `Limit ${formatRupees(budget)}` : 'Set Limit'}
              </span>
              <Pencil size={11} strokeWidth={2.4} aria-hidden="true" />
            </button>
          ) : (
            <span className="privacy-amt shrink-0 rounded-xl bg-white/14 px-3 py-1.5 text-xs font-semibold tabular-nums text-white ring-1 ring-white/20 whitespace-nowrap backdrop-blur-xs">
              {budget > 0 ? `Limit ${formatRupees(budget)}` : 'No limit set'}
            </span>
          )}
        </div>

        {editing && (
          <form
            onSubmit={handleSave}
            className="animate-modal-in mt-4 flex items-center gap-2 rounded-2xl bg-black/25 p-2 ring-1 ring-white/20 backdrop-blur-sm"
          >
            <span className="pl-2 text-sm font-bold text-white/80">₹</span>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={draft}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || (/^\d+$/.test(v) && v.length <= 7)) {
                  setDraft(v);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              placeholder="Monthly limit"
              aria-label="New monthly budget limit"
              className="h-9 min-w-0 flex-1 rounded-xl bg-white/15 px-3 text-sm font-bold tabular-nums text-white placeholder:text-white/55 outline-none focus:bg-white/22"
            />
            <button
              type="submit"
              disabled={saving || !Number(draft)}
              aria-label="Save budget"
              className="tactile-press flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white text-[#141527] hover:opacity-90 disabled:opacity-40"
            >
              <Check size={15} strokeWidth={2.6} />
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Cancel"
              className="tactile-press flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
            >
              <X size={15} />
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="privacy-amt text-3xl font-extrabold tracking-tight tabular-nums leading-tight text-white sm:text-[40px]">
              {over ? 'Over by ' : ''}
              <AnimatedNumber value={over ? -remaining : remaining} />
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-white/80">
              <span>
                {budget > 0
                  ? over
                    ? 'above monthly budget limit'
                    : 'remaining this month'
                  : 'spent so far this month'}
              </span>
              {rolloverAmount > 0 && (
                <span className="privacy-amt rounded-md bg-white/18 px-1.5 py-0.5 text-[10px] font-bold text-white ring-1 ring-white/20">
                  +{formatRupees(rolloverAmount)} rollover
                </span>
              )}
            </p>
          </div>

          {budget > 0 && (
            <BudgetRing
              progress={progress}
              size={72}
              strokeWidth={6}
              label={`${Math.round(rawRatio * 100)}% of budget used`}
            />
          )}
        </div>

        <div className="mt-6">
          {budget > 0 ? (
            <>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-white/20"
                role="progressbar"
                aria-valuenow={Math.round(progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full bg-white transition-[width] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    over ? 'bar-fill-over' : progress >= 0.85 ? 'bar-fill-glow' : ''
                  }`}
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs font-semibold tabular-nums text-white/88">
                <span className="privacy-amt">
                  Spent <AnimatedNumber value={spent} />
                </span>
                <span>{Math.round(rawRatio * 100)}% used</span>
              </div>
            </>
          ) : (
            <p className="privacy-amt text-xs font-semibold tabular-nums text-white/88">
              Total spent <AnimatedNumber value={spent} />
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
