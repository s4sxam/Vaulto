import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useVaulto } from '../../context/VaultoContext';
import {
  analyzeSubscriptions,
  evaluateCreditCard,
} from '../../domain/extraCalculators';
import { Reminder } from '../../types/models';
import { formatRupees, sanitizeNumericInput } from '../../utils/formatters';

interface ExtraSubDraft {
  id: string;
  title: string;
  amount: number;
  frequency: 'MONTHLY' | 'WEEKLY';
}

interface SubscriptionAuditToolProps {
  onOpenPlanner?: () => void;
}

// ── 1. Subscription & Recurring Bill Audit ────────────────────────────────────
export const SubscriptionAuditTool: React.FC<SubscriptionAuditToolProps> = ({
  onOpenPlanner,
}) => {
  const { reminders, showToast } = useVaulto();
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());
  const [customSubs, setCustomSubs] = useState<ExtraSubDraft[]>([]);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftAmount, setDraftAmount] = useState('');
  const [draftFreq, setDraftFreq] = useState<'MONTHLY' | 'WEEKLY'>('MONTHLY');

  const combinedReminders = useMemo<Reminder[]>(() => {
    const extras: Reminder[] = customSubs.map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      dueDay: 1,
      frequency: s.frequency,
      categoryName: 'What-if',
      categoryEmoji: 'repeat',
      note: '',
      lastPaidMonth: '',
      createdAt: 0,
    }));
    return [...reminders, ...extras];
  }, [reminders, customSubs]);

  const audit = useMemo(
    () => analyzeSubscriptions(combinedReminders, excludedIds),
    [combinedReminders, excludedIds]
  );

  const customIds = useMemo(() => new Set(customSubs.map((c) => c.id)), [customSubs]);

  const toggleExclude = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const title = draftTitle.trim();
    const amount = Number(draftAmount) || 0;
    if (!title || amount <= 0) {
      showToast('Enter a name and positive amount', 'warning');
      return;
    }
    const id = `sim_${Date.now()}`;
    setCustomSubs((prev) => [...prev, { id, title, amount, frequency: draftFreq }]);
    setDraftTitle('');
    setDraftAmount('');
  };

  const removeDraft = (id: string) => {
    setCustomSubs((prev) => prev.filter((c) => c.id !== id));
    setExcludedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <Repeat size={16} className="text-family-blue" aria-hidden="true" />
              <span>Subscription &amp; Recurring Audit</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Uncheck recurring bills to preview how much you save every year
            </p>
          </div>
          {excludedIds.size > 0 && (
            <button
              type="button"
              onClick={() => setExcludedIds(new Set())}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-divider bg-card-bg px-2.5 text-xs font-bold text-text-secondary hover:bg-surface-variant hover:text-text-primary"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Interactive what-if subscription adder */}
        <form
          onSubmit={handleAddDraft}
          className="glass-panel-subtle grid grid-cols-12 gap-2 rounded-2xl p-3"
        >
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Add subscription to test (e.g. Gym)"
            aria-label="Subscription name"
            className="glass-input col-span-12 h-9 rounded-lg px-3 text-xs font-semibold text-text-primary outline-none sm:col-span-5"
          />
          <input
            type="text"
            inputMode="numeric"
            value={draftAmount}
            onChange={(e) =>
              setDraftAmount(sanitizeNumericInput(e.target.value, { maxDigits: 7 }))
            }
            placeholder="₹ Amount"
            aria-label="Subscription amount"
            className="glass-input col-span-5 h-9 rounded-lg px-2.5 text-xs font-bold tabular-nums text-text-primary outline-none sm:col-span-3"
          />
          <select
            value={draftFreq}
            onChange={(e) => setDraftFreq(e.target.value as 'MONTHLY' | 'WEEKLY')}
            aria-label="Billing frequency"
            className="glass-input col-span-4 h-9 rounded-lg px-2 text-xs font-bold text-text-primary outline-none sm:col-span-2"
          >
            <option value="MONTHLY">Monthly</option>
            <option value="WEEKLY">Weekly</option>
          </select>
          <button
            type="submit"
            className="col-span-3 inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#141527] px-2 text-xs font-bold text-white hover:bg-saffron dark:bg-saffron dark:hover:bg-saffron-light sm:col-span-2"
          >
            <Plus size={13} />
            <span>Add</span>
          </button>
        </form>

        {audit.items.length === 0 ? (
          <div className="glass-panel-subtle flex flex-col items-center justify-center gap-2 rounded-2xl px-4 py-10 text-center">
            <p className="text-sm font-bold text-text-primary">
              No recurring bills found yet
            </p>
            <p className="max-w-xs text-xs text-text-secondary">
              Add monthly or weekly bills in Planner to audit them automatically, or test one above.
            </p>
            {onOpenPlanner && (
              <button
                type="button"
                onClick={onOpenPlanner}
                className="mt-2 inline-flex h-9 items-center justify-center rounded-xl bg-family-blue px-4 text-xs font-bold text-white hover:bg-[#2d74e6]"
              >
                Open Planner Bills
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-divider rounded-2xl border border-divider bg-card-bg/60">
            {audit.items.map((item) => {
              const isCut = excludedIds.has(item.id);
              const isCustom = customIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 px-3.5 py-3 transition-opacity ${
                    isCut ? 'opacity-55' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!isCut}
                    onChange={() => toggleExclude(item.id)}
                    aria-label={`Keep ${item.title}`}
                    className="h-4 w-4 shrink-0 accent-[#1B8A4E]"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-bold text-text-primary ${
                        isCut ? 'line-through' : ''
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-text-secondary tabular-nums">
                      {formatRupees(item.amount)}/{item.frequency === 'WEEKLY' ? 'wk' : 'mo'}
                      {' · '}
                      {item.categoryName}
                      {isCut ? ' · Simulated cancel' : ''}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="privacy-amt text-sm font-extrabold text-text-primary">
                      {formatRupees(item.annualCost)}
                    </p>
                    <p className="text-[11px] text-text-secondary">/year</p>
                  </div>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => removeDraft(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-5">
        <div className="glass-dark flex flex-col gap-3 rounded-2xl p-5 text-white">
          <p className="text-xs text-white/65">Projected Annual Burn</p>
          <p className="privacy-amt text-3xl font-extrabold tabular-nums">
            {formatRupees(audit.keptAnnual)}
          </p>
          <p className="text-xs text-white/75 tabular-nums">
            {formatRupees(audit.keptMonthly)}/mo across {audit.items.length - audit.canceledCount}{' '}
            active {audit.items.length - audit.canceledCount === 1 ? 'bill' : 'bills'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Original / Year</p>
            <p className="privacy-amt mt-0.5 text-base font-extrabold tabular-nums text-text-primary">
              {formatRupees(audit.totalAnnual)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Original / Month</p>
            <p className="privacy-amt mt-0.5 text-base font-extrabold tabular-nums text-text-primary">
              {formatRupees(audit.totalMonthly)}
            </p>
          </div>
        </div>

        {audit.canceledCount > 0 ? (
          <div className="flex items-start gap-2.5 rounded-2xl bg-deep-green-container/85 p-3.5 text-deep-green">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-extrabold">
                Potential Savings: {formatRupees(audit.savedAnnual)}/yr
              </p>
              <p className="text-xs font-medium tabular-nums">
                Cutting {audit.canceledCount}{' '}
                {audit.canceledCount === 1 ? 'subscription' : 'subscriptions'} frees up{' '}
                {formatRupees(audit.savedMonthly)} every month.
              </p>
            </div>
          </div>
        ) : (
          audit.topDrain && (
            <div className="glass-panel-subtle rounded-2xl p-3.5 text-xs text-text-secondary">
              <p className="font-bold text-text-primary">Largest recurring cost</p>
              <p className="mt-0.5 tabular-nums">
                {audit.topDrain.title} accounts for {formatRupees(audit.topDrain.annualCost)}/yr (
                {audit.totalAnnual > 0
                  ? Math.round((audit.topDrain.annualCost / audit.totalAnnual) * 100)
                  : 0}
                % of recurring spend).
              </p>
            </div>
          )
        )}

        <p className="text-[11px] text-text-secondary">
          Unchecking items only simulates savings here — it does not delete your Planner bills.
        </p>
      </section>
    </div>
  );
};

// ── 2. Credit Card Fee & Cashback Check ───────────────────────────────────────
export const CreditCardEvaluatorTool: React.FC = () => {
  const [monthlySpend, setMonthlySpend] = useState('25000');
  const [rewardRate, setRewardRate] = useState('2');
  const [annualFee, setAnnualFee] = useState('1000');
  const [milestoneBonus, setMilestoneBonus] = useState('1000');
  const [feeWaiverSpend, setFeeWaiverSpend] = useState('200000');

  const result = useMemo(
    () =>
      evaluateCreditCard({
        monthlySpend: Number(monthlySpend) || 0,
        rewardRatePct: Number(rewardRate) || 0,
        annualFee: Number(annualFee) || 0,
        annualMilestoneBonus: Number(milestoneBonus) || 0,
        feeWaiverSpend: Number(feeWaiverSpend) || 0,
      }),
    [monthlySpend, rewardRate, annualFee, milestoneBonus, feeWaiverSpend]
  );

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
            <CreditCard size={16} className="text-saffron" aria-hidden="true" />
            <span>Credit Card Fee &amp; Cashback Check</span>
          </h2>
          <p className="text-xs text-text-secondary">
            Check if a card&apos;s annual fee (with 18% GST) pays off for your spending
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Monthly Card Spend (₹)
            </span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={monthlySpend}
              onChange={(e) =>
                setMonthlySpend(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
              }
              className="glass-input h-11 rounded-xl px-3.5 text-sm font-extrabold tabular-nums text-text-primary outline-none focus:border-saffron"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Effective Cashback / Reward %
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={rewardRate}
              onChange={(e) =>
                setRewardRate(
                  sanitizeNumericInput(e.target.value, {
                    allowDecimal: true,
                    maxDigits: 2,
                    maxDecimals: 2,
                  })
                )
              }
              className="glass-input h-11 rounded-xl px-3.5 text-sm font-extrabold tabular-nums text-text-primary outline-none focus:border-saffron"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Annual Fee (excl. GST, ₹)
            </span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={annualFee}
              onChange={(e) =>
                setAnnualFee(sanitizeNumericInput(e.target.value, { maxDigits: 6 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Milestone / Voucher Bonus (₹/yr)
            </span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={milestoneBonus}
              onChange={(e) =>
                setMilestoneBonus(sanitizeNumericInput(e.target.value, { maxDigits: 6 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-secondary">
            Fee Waiver Annual Spend Target (₹, 0 if none)
          </span>
          <input
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={feeWaiverSpend}
            onChange={(e) =>
              setFeeWaiverSpend(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
            }
            className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
          />
        </label>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-5">
        <div
          className={`flex items-start gap-2.5 rounded-2xl p-3.5 ${
            result.worthIt
              ? 'bg-deep-green-container/85 text-deep-green'
              : 'bg-danger-bg/90 text-danger'
          }`}
        >
          {result.worthIt ? (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          ) : (
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
          )}
          <div>
            <p className="text-sm font-extrabold">
              {result.worthIt ? 'Worth Keeping' : 'Fee Exceeds Rewards'}
            </p>
            <p className="text-xs font-medium tabular-nums">
              {result.worthIt
                ? `Net gain of ${formatRupees(result.netBenefit)}/yr (${result.effectiveReturnPct}% effective return).`
                : `Net loss of ${formatRupees(-result.netBenefit)}/yr at your current spend.`}
            </p>
          </div>
        </div>

        <div className="glass-dark flex flex-col gap-1.5 rounded-2xl p-4 text-white">
          <p className="text-xs text-white/65">Net Annual Benefit</p>
          <p
            className={`privacy-amt text-3xl font-extrabold tabular-nums ${
              result.netBenefit >= 0 ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {result.netBenefit < 0
              ? `-${formatRupees(-result.netBenefit)}`
              : formatRupees(result.netBenefit)}
          </p>
          <p className="text-xs text-white/75 tabular-nums">
            Annual spend: {formatRupees(result.annualSpend)} ·{' '}
            {result.feeWaived ? 'Fee waived' : `Fee incl. GST: ${formatRupees(result.effectiveFee)}`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Gross Rewards</p>
            <p className="privacy-amt mt-0.5 text-base font-extrabold tabular-nums text-text-primary">
              {formatRupees(result.grossRewards)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Breakeven / Month</p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums text-text-primary">
              {result.breakevenMonthlySpend > 0
                ? formatRupees(result.breakevenMonthlySpend)
                : '₹0'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
