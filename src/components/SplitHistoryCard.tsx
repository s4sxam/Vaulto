import React, { useMemo, useState } from 'react';
import {
  Check,
  MessageCircle,
  Plus,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import {
  formatMoneyExact,
  splitAmountByPercent,
  splitAmountEqual,
  sumAmounts,
  toMinorUnits,
  validateAndReconcileSplit,
} from '../domain/money';
import { SplitParticipant } from '../types/models';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatDate, formatRupees, sanitizeNumericInput } from '../utils/formatters';

interface SplitHistoryCardProps {
  currentTotal: number;
  currentPeople: number;
  perPerson: number;
}

type SplitMode = 'equal' | 'amount' | 'percent';

interface CustomRow {
  id: string;
  name: string;
  value: string;
}

export const SplitHistoryCard: React.FC<SplitHistoryCardProps> = ({
  currentTotal,
  currentPeople,
}) => {
  const {
    splits,
    profile,
    addSplit,
    toggleSplitParticipant,
    deleteSplit,
    showToast,
  } = useVaulto();

  const defaultPayer = profile?.name?.split(' ')[0] || 'You';
  const [title, setTitle] = useState('');
  const [paidBy, setPaidBy] = useState(defaultPayer);
  const [namesRaw, setNamesRaw] = useState('');
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [customRows, setCustomRows] = useState<CustomRow[]>([
    { id: 'c1', name: defaultPayer, value: '' },
    { id: 'c2', name: 'Friend 1', value: '' },
  ]);
  const [saving, setSaving] = useState(false);

  // Aggregate unsettled balances across all saved splits using minor units
  const settlements = useMemo(() => {
    const map = new Map<
      string,
      { debtor: string; creditor: string; minor: number; count: number }
    >();
    let totalPendingMinor = 0;

    for (const s of splits) {
      const creditor = s.paidBy.trim() || 'You';
      for (const p of s.participants) {
        if (p.settled || p.name.toLowerCase() === creditor.toLowerCase() || p.share <= 0) {
          continue;
        }
        const shareMinor = toMinorUnits(p.share);
        const key = `${p.name.toLowerCase()}__${creditor.toLowerCase()}`;
        const prev = map.get(key);
        map.set(key, {
          debtor: p.name,
          creditor,
          minor: (prev?.minor ?? 0) + shareMinor,
          count: (prev?.count ?? 0) + 1,
        });
        totalPendingMinor += shareMinor;
      }
    }

    return {
      totalPending: totalPendingMinor / 100,
      balances: Array.from(map.values())
        .map((b) => ({
          debtor: b.debtor,
          creditor: b.creditor,
          amount: b.minor / 100,
          count: b.count,
        }))
        .sort((a, b) => b.amount - a.amount),
    };
  }, [splits]);

  const customSum = useMemo(() => {
    if (splitMode === 'amount') {
      return sumAmounts(customRows.map((r) => Math.max(Number(r.value) || 0, 0)));
    }
    const pctScaled = customRows.reduce(
      (s, r) => s + Math.round(Math.max(Number(r.value) || 0, 0) * 100),
      0
    );
    return pctScaled / 100;
  }, [customRows, splitMode]);

  const duplicateNames = useMemo(() => {
    if (splitMode === 'equal') return false;
    const seen = new Set<string>();
    for (const r of customRows) {
      const k = r.name.trim().toLowerCase();
      if (!k) continue;
      if (seen.has(k)) return true;
      seen.add(k);
    }
    return false;
  }, [customRows, splitMode]);

  const customValid = useMemo(() => {
    if (splitMode === 'equal') return true;
    const named = customRows.filter((r) => r.name.trim().length > 0);
    if (named.length < 2 || duplicateNames) return false;
    if (splitMode === 'amount') {
      return toMinorUnits(customSum) === toMinorUnits(currentTotal);
    }
    return Math.round(customSum * 100) === 10000;
  }, [splitMode, customRows, customSum, currentTotal, duplicateNames]);

  const handleSaveSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentTotal <= 0 || saving || !customValid) return;

    const payer = paidBy.trim() || 'You';
    let participants: SplitParticipant[];

    try {
      if (splitMode === 'equal') {
        const customNames = namesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20);
        if (customNames.length > 0) {
          const shares = splitAmountEqual(currentTotal, customNames.length);
          participants = customNames.map((name, idx) => ({
            name: name.slice(0, 30),
            share: shares[idx],
            settled: name.toLowerCase() === payer.toLowerCase(),
          }));
        } else {
          const count = Math.max(Math.min(currentPeople, 20), 2);
          const shares = splitAmountEqual(currentTotal, count);
          participants = Array.from({ length: count }, (_, idx) => {
            const name = idx === 0 ? payer : `Friend ${idx}`;
            return {
              name,
              share: shares[idx],
              settled: idx === 0,
            };
          });
        }
      } else if (splitMode === 'amount') {
        const activeRows = customRows
          .filter((r) => r.name.trim().length > 0)
          .slice(0, 20);
        participants = activeRows.map((r) => ({
          name: r.name.trim().slice(0, 30),
          share: Math.max(Number(r.value) || 0, 0),
          settled: r.name.trim().toLowerCase() === payer.toLowerCase(),
        }));
      } else {
        const activeRows = customRows
          .filter((r) => r.name.trim().length > 0)
          .slice(0, 20);
        const pcts = activeRows.map((r) => Math.max(Number(r.value) || 0, 0));
        const shares = splitAmountByPercent(currentTotal, pcts);
        participants = activeRows.map((r, idx) => ({
          name: r.name.trim().slice(0, 30),
          share: shares[idx],
          settled: r.name.trim().toLowerCase() === payer.toLowerCase(),
        }));
      }

      participants = validateAndReconcileSplit(currentTotal, participants);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid split bill.', 'warning');
      return;
    }

    setSaving(true);
    try {
      await addSplit({
        title: title.trim() || `Split Bill (${participants.length})`,
        totalAmount: currentTotal,
        paidBy: payer,
        participants,
      });
      setTitle('');
      setNamesRaw('');
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save split bill.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Running Who-Owes-Whom Settlement Summary */}
      {settlements.balances.length > 0 && (
        <section className="glass-panel flex flex-col gap-3 rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-text-primary">
                Settlement Balances
              </h3>
              <p className="text-xs text-text-secondary">
                Combined unsettled amounts across all saved splits
              </p>
            </div>
            <span className="privacy-amt shrink-0 rounded-full bg-saffron-container px-2.5 py-1 text-[11px] font-bold tabular-nums text-saffron-dark dark:text-saffron-light">
              {formatRupees(settlements.totalPending)} pending
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {settlements.balances.map((b) => {
              const msg = `Hi ${b.debtor}, quick reminder from Vaulto: you owe ${b.creditor} ${formatRupees(b.amount)} across ${b.count} split ${b.count === 1 ? 'bill' : 'bills'}.`;
              return (
                <div
                  key={`${b.debtor}_${b.creditor}`}
                  className="glass-panel-subtle flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-text-primary">
                      <span className="font-bold">{b.debtor}</span> owes{' '}
                      <span className="font-bold">{b.creditor}</span>
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      {b.count} unsettled {b.count === 1 ? 'bill' : 'bills'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="privacy-amt text-sm font-extrabold tabular-nums text-saffron-dark dark:text-saffron-light">
                      {formatRupees(b.amount)}
                    </span>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Remind ${b.debtor} on WhatsApp`}
                      aria-label={`Remind ${b.debtor} on WhatsApp`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-deep-green/12 text-deep-green transition-colors hover:bg-deep-green/20"
                    >
                      <MessageCircle size={14} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Save current split form (supports Equal, Custom ₹, or Percent %) */}
      <form
        onSubmit={handleSaveSplit}
        className="glass-panel flex flex-col gap-3 rounded-[24px] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-text-primary">
              Save Split &amp; Track Who Owes Who
            </h3>
            <p className="text-xs text-text-secondary">
              Choose equal, exact rupee amounts, or percentage shares
            </p>
          </div>
        </div>

        <div className="glass-panel-subtle grid grid-cols-3 gap-1 rounded-xl p-1">
          {(
            [
              { id: 'equal', label: 'Equal' },
              { id: 'amount', label: 'Custom (₹)' },
              { id: 'percent', label: 'Percent (%)' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSplitMode(m.id)}
              className={`h-8 rounded-lg text-xs font-bold transition-all ${
                splitMode === m.id
                  ? 'bg-[#141527] text-white shadow-xs dark:bg-saffron'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            maxLength={40}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Label (e.g. Goa dinner)"
            aria-label="Split bill title"
            className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none"
          />
          <input
            type="text"
            maxLength={30}
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
            placeholder="Paid by (e.g. You)"
            aria-label="Paid by"
            className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none"
          />
        </div>

        {splitMode === 'equal' ? (
          <input
            type="text"
            value={namesRaw}
            onChange={(e) => setNamesRaw(e.target.value)}
            placeholder="Names separated by commas (optional, e.g. Rahul, Priya, Amit)"
            aria-label="Participant names"
            className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none"
          />
        ) : (
          <div className="flex flex-col gap-2">
            {customRows.map((row, idx) => (
              <div key={row.id} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={30}
                  value={row.name}
                  onChange={(e) =>
                    setCustomRows((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, name: e.target.value } : r
                      )
                    )
                  }
                  placeholder={`Person ${idx + 1}`}
                  className="glass-input h-9 flex-1 rounded-xl px-3 text-xs font-semibold text-text-primary outline-none"
                />
                <div className="relative w-28 shrink-0">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.value}
                    onChange={(e) => {
                      const clean = sanitizeNumericInput(e.target.value, {
                        allowDecimal: true,
                        maxDigits: splitMode === 'percent' ? 3 : 8,
                      });
                      setCustomRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, value: clean } : r
                        )
                      );
                    }}
                    placeholder={splitMode === 'amount' ? '₹' : '%'}
                    aria-label={`${row.name || 'Person'} share`}
                    className="glass-input h-9 w-full rounded-xl px-3 pr-6 text-xs font-bold tabular-nums text-text-primary outline-none"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] font-bold text-text-secondary">
                    {splitMode === 'amount' ? '₹' : '%'}
                  </span>
                </div>
                {customRows.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCustomRows((prev) => prev.filter((r) => r.id !== row.id))
                    }
                    aria-label="Remove person"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  setCustomRows((prev) =>
                    prev.length >= 20
                      ? prev
                      : [
                          ...prev,
                          {
                            id: `c_${Date.now()}`,
                            name: `Friend ${prev.length}`,
                            value: '',
                          },
                        ]
                  )
                }
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-divider bg-card-bg px-2.5 text-xs font-bold text-text-primary hover:bg-surface-variant"
              >
                <Plus size={12} />
                <span>Add Person</span>
              </button>
              <span
                className={`text-xs font-bold tabular-nums ${
                  customValid ? 'text-deep-green' : 'text-danger'
                }`}
              >
                {duplicateNames
                  ? 'Duplicate participant names'
                  : splitMode === 'amount'
                    ? `${formatMoneyExact(customSum)} / ${formatMoneyExact(currentTotal)}`
                    : `${Math.round(customSum * 100) / 100}% / 100%`}
              </span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={currentTotal <= 0 || saving || !customValid}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-family-blue text-xs font-bold text-white transition-colors hover:bg-[#2d74e6] disabled:opacity-50"
        >
          <Save size={14} />
          <span>{saving ? 'Saving...' : 'Save to Split History'}</span>
        </button>
      </form>

      {/* Split history list */}
      {splits.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-[24px] py-10 text-center">
          <Users size={22} className="text-text-secondary/60" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-text-primary">
            No saved splits yet
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            Save a bill split above to track settlements over time.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {splits.map((split) => {
            const unsettledCount = split.participants.filter((p) => !p.settled).length;
            const allSettled = unsettledCount === 0;
            return (
              <div
                key={split.id}
                className="glass-panel flex flex-col gap-3 rounded-[24px] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-text-primary">
                        {split.title}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          allSettled
                            ? 'bg-deep-green-container text-deep-green'
                            : 'bg-saffron-container text-saffron-dark dark:text-saffron-light'
                        }`}
                      >
                        {allSettled ? 'Settled' : `${unsettledCount} owes`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                      Paid by <strong className="text-text-primary">{split.paidBy}</strong> · Total{' '}
                      <span className="privacy-amt">{formatRupees(split.totalAmount)}</span> ·{' '}
                      {formatDate(split.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void deleteSplit(split.id).catch((err) =>
                        showToast(
                          formatFirestoreActionError(err, 'Could not delete split.'),
                          'warning'
                        )
                      )
                    }
                    aria-label={`Delete ${split.title}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-text-secondary/60 hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {split.participants.map((p, idx) => (
                    <button
                      key={`${split.id}_${idx}`}
                      type="button"
                      onClick={() =>
                        void toggleSplitParticipant(split, idx).catch((err) =>
                          showToast(
                            formatFirestoreActionError(err, 'Could not update split.'),
                            'warning'
                          )
                        )
                      }
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                        p.settled
                          ? 'border-deep-green/25 bg-deep-green-container/50'
                          : 'glass-panel-subtle border-divider hover:border-saffron/40'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            p.settled
                              ? 'border-deep-green bg-deep-green text-white'
                              : 'border-divider bg-card-bg'
                          }`}
                        >
                          {p.settled && <Check size={12} strokeWidth={3} />}
                        </span>
                        <span
                          className={`truncate text-xs font-semibold ${
                            p.settled
                              ? 'text-text-secondary line-through'
                              : 'text-text-primary'
                          }`}
                        >
                          {p.name}
                        </span>
                      </div>
                      <span
                        className={`privacy-amt shrink-0 text-xs font-bold tabular-nums ${
                          p.settled ? 'text-deep-green' : 'text-saffron-dark dark:text-saffron-light'
                        }`}
                      >
                        {formatMoneyExact(p.share)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
