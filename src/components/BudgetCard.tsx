import React from 'react';
import { SpaceType } from '../types/models';
import { formatRupees } from '../utils/formatters';
import { AvatarBadge } from './AvatarBadge';
import { BudgetRing } from './BudgetRing';

interface BudgetCardProps {
  spaceType: SpaceType;
  title: string;
  avatarKey?: string;
  budget: number;
  spent: number;
  remaining: number;
}

export const BudgetCard: React.FC<BudgetCardProps> = ({
  spaceType,
  title,
  avatarKey,
  budget,
  spent,
  remaining,
}) => {
  const over = remaining < 0;
  const rawRatio = budget > 0 ? spent / budget : 0;
  const progress = Math.min(Math.max(rawRatio, 0), 1);

  const gradientClass = over
    ? 'bg-gradient-to-br from-[#B71C1C] via-[#D32F2F] to-[#E55858]'
    : spaceType === SpaceType.FAMILY
    ? 'bg-gradient-to-br from-[#161E3A] via-[#1D4ED8] to-[#3A86FF]'
    : 'bg-gradient-to-br from-[#1E142E] via-[#6B21A8] to-[#9C27B0]';

  return (
    <section
      className={`relative overflow-hidden rounded-[26px] p-6 text-white shadow-[0_18px_40px_rgba(26,26,46,0.16)] ring-1 ring-white/10 transition-colors duration-300 ${gradientClass}`}
      aria-label={`${title} budget summary`}
    >
      {/* Subtle architectural grid & ambient sheen */}
      <div
        aria-hidden="true"
        className="bg-card-grid pointer-events-none absolute inset-0 opacity-75"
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
              <AvatarBadge avatarKey={avatarKey} size="md" variant="glass" />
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

          <span className="shrink-0 rounded-xl bg-white/14 px-3 py-1.5 text-xs font-semibold tabular-nums text-white ring-1 ring-white/20 whitespace-nowrap backdrop-blur-xs">
            {budget > 0 ? `Limit ${formatRupees(budget)}` : 'No limit set'}
          </span>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-3xl font-extrabold tracking-tight tabular-nums leading-tight text-white sm:text-[40px]">
              {over ? `Over by ${formatRupees(-remaining)}` : formatRupees(remaining)}
            </p>
            <p className="mt-1 text-sm text-white/80">
              {budget > 0
                ? over
                  ? 'above monthly budget limit'
                  : 'remaining this month'
                : 'spent so far this month'}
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
                  className="h-full rounded-full bg-white transition-all duration-500 ease-out"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs font-semibold tabular-nums text-white/88">
                <span>Spent {formatRupees(spent)}</span>
                <span>{Math.round(rawRatio * 100)}% used</span>
              </div>
            </>
          ) : (
            <p className="text-xs font-semibold tabular-nums text-white/88">
              Total spent {formatRupees(spent)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
