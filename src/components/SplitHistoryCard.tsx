import React, { useMemo, useState } from 'react';
import { Check, Save, Trash2, Users } from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { SplitParticipant } from '../types/models';
import { formatDate, formatRupees } from '../utils/formatters';

interface SplitHistoryCardProps {
  currentTotal: number;
  currentPeople: number;
  perPerson: number;
}

export const SplitHistoryCard: React.FC<SplitHistoryCardProps> = ({
  currentTotal,
  currentPeople,
  perPerson,
}) => {
  const { splits, profile, addSplit, toggleSplitParticipant, deleteSplit } =
    useVaulto();

  const [title, setTitle] = useState('');
  const [paidBy, setPaidBy] = useState(profile?.name?.split(' ')[0] || 'You');
  const [namesRaw, setNamesRaw] = useState('');
  const [saving, setSaving] = useState(false);

  const pendingOwedTotal = useMemo(() => {
    let sum = 0;
    for (const s of splits) {
      for (const p of s.participants) {
        if (!p.settled && p.name.toLowerCase() !== s.paidBy.toLowerCase()) {
          sum += p.share;
        }
      }
    }
    return sum;
  }, [splits]);

  const handleSaveSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentTotal <= 0 || saving) return;

    const customNames = namesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);

    let participants: SplitParticipant[];
    if (customNames.length > 0) {
      const share = Math.round((currentTotal / customNames.length) * 100) / 100;
      participants = customNames.map((name) => ({
        name: name.slice(0, 30),
        share,
        settled: name.toLowerCase() === (paidBy.trim() || 'You').toLowerCase(),
      }));
    } else {
      const count = Math.max(Math.min(currentPeople, 20), 2);
      const payer = paidBy.trim() || 'You';
      participants = Array.from({ length: count }, (_, idx) => {
        const name = idx === 0 ? payer : `Friend ${idx}`;
        return {
          name,
          share: Math.round(perPerson * 100) / 100,
          settled: idx === 0,
        };
      });
    }

    setSaving(true);
    try {
      await addSplit({
        title: title.trim() || `Split Bill (${participants.length})`,
        totalAmount: currentTotal,
        paidBy: paidBy.trim() || 'You',
        participants,
      });
      setTitle('');
      setNamesRaw('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Save current split form */}
      <form
        onSubmit={handleSaveSplit}
        className="glass-panel flex flex-col gap-3 rounded-[24px] p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-text-primary">
              Save Split &amp; Track Who Owes Who
            </h3>
            <p className="text-xs text-text-secondary">
              Save the calculation above and tick people off as they pay you back
            </p>
          </div>
          {pendingOwedTotal > 0 && (
            <span className="shrink-0 rounded-full bg-saffron-container px-2.5 py-1 text-[11px] font-bold tabular-nums text-saffron-dark dark:text-saffron-light">
              {formatRupees(pendingOwedTotal)} pending
            </span>
          )}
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

        <input
          type="text"
          value={namesRaw}
          onChange={(e) => setNamesRaw(e.target.value)}
          placeholder="Names separated by commas (optional, e.g. Rahul, Priya, Amit)"
          aria-label="Participant names"
          className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none"
        />

        <button
          type="submit"
          disabled={currentTotal <= 0 || saving}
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
                      {formatRupees(split.totalAmount)} · {formatDate(split.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteSplit(split.id)}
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
                      onClick={() => toggleSplitParticipant(split, idx)}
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
                        className={`shrink-0 text-xs font-bold tabular-nums ${
                          p.settled ? 'text-deep-green' : 'text-saffron-dark dark:text-saffron-light'
                        }`}
                      >
                        {formatRupees(p.share)}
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
