import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Loader2,
  Plus,
  Repeat,
  SlidersHorizontal,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import {
  computeSubscriptionOverview,
  SUBSCRIPTION_PRESETS,
} from '../domain/subscriptions';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatRupees, sanitizeNumericInput } from '../utils/formatters';
import { AnimatedNumber } from './AnimatedNumber';
import { CategoryIconBox } from './CategoryIcon';
import { LiquidButton } from './LiquidButton';
import { SmoothAccordion } from './SmoothAccordion';

const REVIEW_KEY = 'vaulto_sub_reviewed_v1';
const OVERRIDE_KEY = 'vaulto_sub_overrides_v1';

function readJsonMap<T>(key: string): Record<string, T> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

export const SubscriptionsPanel: React.FC = () => {
  const { reminders, categories, addReminder, toggleReminderPaid, showToast } =
    useVaulto();

  const [reviewedMap, setReviewedMap] = useState<Record<string, number>>(() =>
    readJsonMap<number>(REVIEW_KEY)
  );
  const [overrides, setOverrides] = useState<Record<string, boolean>>(() =>
    readJsonMap<boolean>(OVERRIDE_KEY)
  );
  const [showAdd, setShowAdd] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('1');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const overview = useMemo(
    () => computeSubscriptionOverview(reminders, reviewedMap, overrides),
    [reminders, reviewedMap, overrides]
  );

  const recurringReminders = useMemo(
    () => reminders.filter((r) => r.frequency !== 'ONCE'),
    [reminders]
  );

  const includedIds = useMemo(
    () => new Set(overview.items.map((i) => i.reminder.id)),
    [overview.items]
  );

  const markReviewed = (id: string) => {
    setReviewedMap((prev) => {
      const next = { ...prev, [id]: Date.now() };
      try {
        window.localStorage.setItem(REVIEW_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    showToast('Marked as reviewed');
  };

  const toggleInclude = (id: string, currentlyIncluded: boolean) => {
    setOverrides((prev) => {
      const next = { ...prev, [id]: !currentlyIncluded };
      try {
        window.localStorage.setItem(OVERRIDE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleAddSub = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    const day = Math.min(Math.max(Number(dueDay) || 1, 1), 31);
    if (!title.trim() || !(amt > 0)) {
      showToast('Enter a subscription name and amount', 'warning');
      return;
    }
    const billsCat =
      categories.find((c) => c.name.toLowerCase() === 'bills') ?? categories[0];
    setSaving(true);
    try {
      await addReminder({
        title: title.trim(),
        amount: amt,
        dueDay: day,
        frequency: 'MONTHLY',
        categoryName: billsCat?.name ?? 'Bills',
        categoryEmoji: billsCat?.emoji ?? 'icon:zap',
        note: note.trim() ? `${note.trim()} (subscription)` : 'Subscription renewal',
      });
      setTitle('');
      setAmount('');
      setDueDay('1');
      setNote('');
      setShowAdd(false);
    } catch (err) {
      showToast(
        formatFirestoreActionError(err, 'Could not add subscription.'),
        'warning'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 animate-rise-in">
      {/* Dark Frosted Run-Rate Banner */}
      <div className="glass-dark relative overflow-hidden rounded-[24px] p-5 text-white">
        <div className="bg-card-grid pointer-events-none absolute inset-0 opacity-50" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full bg-personal-purple/30 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/65">
                <Repeat size={12} />
                <span>Subscriptions · {overview.items.length} active</span>
              </p>
              <p className="privacy-amt mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl">
                <AnimatedNumber value={overview.monthlyTotal} />
                <span className="ml-1 text-xs font-medium text-white/60">/month</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-white/60">Yearly Run Rate</p>
              <p className="privacy-amt text-base font-extrabold text-saffron-light tabular-nums">
                <AnimatedNumber value={overview.yearlyTotal} />
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-3 text-xs text-white/75">
            <span>
              {overview.nextRenewal ? (
                <>
                  Next renewal:{' '}
                  <strong className="text-white">
                    {overview.nextRenewal.reminder.title}
                  </strong>{' '}
                  ({overview.nextRenewal.dueLabel})
                </>
              ) : (
                'No upcoming renewals tracked'
              )}
            </span>
            {overview.needsReviewCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-saffron/25 px-2 py-0.5 text-[11px] font-bold text-saffron-light">
                <AlertTriangle size={11} />
                <span>{overview.needsReviewCount} to review</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((p) => !p)}
            className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-personal-purple px-3.5 text-xs font-bold text-white hover:bg-[#7e1fa2]"
          >
            <Plus size={14} />
            <span>{showAdd ? 'Close' : 'Add Subscription'}</span>
          </button>
          {recurringReminders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowManage((p) => !p)}
              className={`tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                showManage
                  ? 'bg-[#141527] text-white dark:bg-saffron'
                  : 'glass-panel-subtle text-text-secondary hover:text-text-primary'
              }`}
            >
              <SlidersHorizontal size={13} />
              <span>Pick from Bills</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Subscription Form */}
      <SmoothAccordion open={showAdd}>
        <form
          onSubmit={(e) => void handleAddSub(e)}
          className="glass-panel flex flex-col gap-3 rounded-[22px] p-4"
        >
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {SUBSCRIPTION_PRESETS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => {
                  setTitle(p.title);
                  setAmount(p.amount);
                  setDueDay(p.dueDay);
                }}
                className="glass-panel-subtle shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:bg-surface-variant hover:text-text-primary"
              >
                {p.title}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              maxLength={40}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Service name (e.g. Netflix)"
              className="glass-input h-10 rounded-xl px-3 text-xs font-medium text-text-primary outline-none focus:border-personal-purple sm:col-span-2"
            />
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) =>
                setAmount(
                  sanitizeNumericInput(e.target.value, {
                    allowDecimal: true,
                    maxDigits: 7,
                  })
                )
              }
              placeholder="₹ / month"
              className="glass-input h-10 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none focus:border-personal-purple"
            />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[120px_1fr_auto]">
            <input
              type="text"
              inputMode="numeric"
              value={dueDay}
              onChange={(e) =>
                setDueDay(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
              }
              placeholder="Day (1-31)"
              className="glass-input h-9 rounded-xl px-3 text-xs tabular-nums text-text-primary outline-none focus:border-personal-purple"
            />
            <input
              type="text"
              maxLength={60}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Account / plan note (optional)"
              className="glass-input h-9 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-personal-purple"
            />
            <LiquidButton
              type="submit"
              variant="primary"
              disabled={saving}
              className="h-9 rounded-xl px-4 text-xs"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <span>Save</span>}
            </LiquidButton>
          </div>
        </form>
      </SmoothAccordion>

      {/* Pick which recurring bills belong in Subscriptions */}
      <SmoothAccordion open={showManage}>
        <div className="glass-panel flex flex-col gap-2 rounded-[22px] p-4">
          <p className="text-xs font-bold text-text-primary">
            Choose which recurring bills are subscriptions
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {recurringReminders.map((rem) => {
              const active = includedIds.has(rem.id);
              return (
                <button
                  key={rem.id}
                  type="button"
                  onClick={() => toggleInclude(rem.id, active)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'border-personal-purple/40 bg-personal-purple/10 text-text-primary'
                      : 'border-divider bg-card-bg/60 text-text-secondary hover:bg-surface-variant'
                  }`}
                >
                  <span className="truncate font-semibold">{rem.title}</span>
                  <span className="shrink-0 text-[10px] font-bold">
                    {active ? 'Included' : 'Add'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </SmoothAccordion>

      {/* Subscription list */}
      {overview.items.length === 0 ? (
        <div className="glass-panel flex flex-col items-center rounded-[24px] px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-personal-purple/12 text-personal-purple">
            <CalendarClock size={22} />
          </span>
          <p className="mt-3 text-sm font-bold text-text-primary">
            No subscriptions detected yet
          </p>
          <p className="mt-1 max-w-xs text-xs text-text-secondary">
            Add OTT, music, gym, or cloud renewals above—or pick existing recurring bills—to track your yearly run rate.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {overview.items.map((item) => (
            <div
              key={item.reminder.id}
              className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-[20px] p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CategoryIconBox
                  iconKey={item.reminder.categoryEmoji}
                  name={item.reminder.title}
                  size="md"
                  colorHex={item.needsReview ? '#FF6B00' : '#8B2FC9'}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-text-primary">
                      {item.reminder.title}
                    </p>
                    {item.needsReview && (
                      <span className="rounded-md bg-saffron-container px-1.5 py-0.5 text-[10px] font-bold text-saffron-dark dark:text-saffron-light">
                        Review?
                      </span>
                    )}
                    {item.isPaid && (
                      <span className="rounded-md bg-deep-green/12 px-1.5 py-0.5 text-[10px] font-bold text-deep-green">
                        Paid
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-text-secondary tabular-nums">
                    {item.dueLabel} · {formatRupees(item.yearlyCost)}/yr
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="privacy-amt text-sm font-extrabold tabular-nums text-text-primary">
                  {formatRupees(item.monthlyCost)}
                  <span className="text-[10px] font-semibold text-text-secondary">/mo</span>
                </span>
                {item.needsReview && (
                  <button
                    type="button"
                    onClick={() => markReviewed(item.reminder.id)}
                    className="tactile-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-saffron-container px-2.5 text-[11px] font-bold text-saffron-dark hover:opacity-90 dark:text-saffron-light"
                  >
                    <Check size={12} />
                    <span>Keep</span>
                  </button>
                )}
                {!item.isPaid && (
                  <button
                    type="button"
                    onClick={() =>
                      void toggleReminderPaid(item.reminder, true).catch((err) =>
                        showToast(
                          formatFirestoreActionError(err, 'Could not mark paid.'),
                          'warning'
                        )
                      )
                    }
                    className="tactile-press inline-flex h-8 cursor-pointer items-center rounded-xl bg-deep-green/12 px-2.5 text-[11px] font-bold text-deep-green hover:bg-deep-green/20"
                  >
                    Pay
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
