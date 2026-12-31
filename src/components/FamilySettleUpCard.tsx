import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Scale,
  Share2,
} from 'lucide-react';
import {
  buildSettlementSummaryText,
  calculateFamilySettlements,
} from '../domain/settlements';
import { Expense, FamilyGroup, PublicProfile } from '../types/models';
import { formatRupees } from '../utils/formatters';
import { AnimatedNumber } from './AnimatedNumber';
import { SparkleBurst } from './SparkleBurst';

interface FamilySettleUpCardProps {
  family: FamilyGroup;
  expenses: Expense[];
  memberPublicProfiles: Record<string, PublicProfile>;
  currentUid?: string;
  monthLabel: string;
}

export const FamilySettleUpCard: React.FC<FamilySettleUpCardProps> = ({
  family,
  expenses,
  memberPublicProfiles,
  currentUid,
  monthLabel,
}) => {
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => {
    const members = family.members.map((uid) => {
      const pub = memberPublicProfiles[uid];
      const snap = family.memberProfiles?.[uid];
      const fallback = uid === currentUid ? 'You' : 'Member';
      return {
        uid,
        name: pub?.name || snap?.name || fallback,
      };
    });
    return calculateFamilySettlements(members, expenses);
  }, [family.members, family.memberProfiles, memberPublicProfiles, currentUid, expenses]);

  const summaryText = useMemo(
    () => buildSettlementSummaryText(family.name, monthLabel, report, formatRupees),
    [family.name, monthLabel, report]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (family.members.length < 2 && expenses.length === 0) {
    return null;
  }

  return (
    <section className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-deep-green/12 text-deep-green dark:bg-deep-green/20"
            aria-hidden="true"
          >
            <Scale size={17} strokeWidth={2.2} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-text-primary">
              Family Settle-Up
            </h2>
            <p className="text-[11px] text-text-secondary">
              Equal split across {report.memberCount}{' '}
              {report.memberCount === 1 ? 'member' : 'members'} · {monthLabel}
            </p>
          </div>
        </div>

        {report.totalShared > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="glass-panel-subtle inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-variant"
            >
              {copied ? <Check size={13} className="text-deep-green" /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(summaryText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-deep-green px-2.5 text-xs font-bold text-white transition-colors hover:bg-[#15703e]"
            >
              <Share2 size={13} />
              <span>Share</span>
            </a>
          </div>
        )}
      </div>

      {report.totalShared === 0 ? (
        <p className="text-xs text-text-secondary">
          Log shared family expenses in {monthLabel} to see who owes whom.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="glass-panel-subtle rounded-xl p-3">
              <p className="text-[11px] font-semibold text-text-secondary">
                Shared Total
              </p>
              <p className="privacy-amt mt-0.5 text-base font-extrabold tabular-nums text-text-primary">
                <AnimatedNumber value={report.totalShared} />
              </p>
            </div>
            <div className="glass-panel-subtle rounded-xl p-3">
              <p className="text-[11px] font-semibold text-text-secondary">
                Equal Share / Member
              </p>
              <p className="privacy-amt mt-0.5 text-base font-extrabold tabular-nums text-family-blue">
                <AnimatedNumber value={report.perMemberShare} />
              </p>
            </div>
          </div>

          {report.isSettled ? (
            <div className="relative flex items-center gap-2 rounded-xl bg-deep-green/10 px-3.5 py-2.5 text-xs font-semibold text-deep-green">
              <SparkleBurst key={monthLabel} triggerKey={1} />
              <CheckCircle2 size={15} />
              <span>All settled up — everyone paid an equal share.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                Minimal Transfers
              </p>
              {report.transfers.map((t, idx) => (
                <div
                  key={`${t.fromUid}-${t.toUid}-${idx}`}
                  className="glass-panel-subtle flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-text-primary">
                    <span className="truncate">{t.fromName}</span>
                    <ArrowRight size={13} className="shrink-0 text-text-secondary" />
                    <span className="truncate">{t.toName}</span>
                  </div>
                  <span className="privacy-amt shrink-0 text-sm font-extrabold tabular-nums text-saffron-dark dark:text-saffron-light">
                    {formatRupees(t.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-1.5 pt-0.5 sm:grid-cols-2">
            {report.balances.map((b) => {
              const isPos = b.net > 0;
              const isNeg = b.net < 0;
              return (
                <div
                  key={b.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-divider/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-text-primary">
                      {b.name}
                      {b.uid === currentUid ? ' (You)' : ''}
                    </p>
                    <p className="privacy-amt text-[11px] text-text-secondary tabular-nums">
                      Paid {formatRupees(b.paid)}
                    </p>
                  </div>
                  <span
                    className={`privacy-amt shrink-0 font-bold tabular-nums ${
                      isPos
                        ? 'text-deep-green'
                        : isNeg
                        ? 'text-danger'
                        : 'text-text-secondary'
                    }`}
                  >
                    {isPos
                      ? `+${formatRupees(b.net)}`
                      : isNeg
                      ? `−${formatRupees(Math.abs(b.net))}`
                      : 'Settled'}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
