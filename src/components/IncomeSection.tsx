import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { IncomeSource } from '../types/models';
import { formatDate, formatRupees } from '../utils/formatters';

const INCOME_SOURCES: { id: IncomeSource; label: string }[] = [
  { id: 'SALARY', label: 'Salary' },
  { id: 'FREELANCE', label: 'Freelance' },
  { id: 'BUSINESS', label: 'Business' },
  { id: 'REFUND', label: 'Refund' },
  { id: 'GIFT', label: 'Gift' },
  { id: 'OTHER', label: 'Other' },
];

function todayDateInput(month: number, year: number): string {
  const now = new Date();
  if (now.getMonth() + 1 === month && now.getFullYear() === year) {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

export const IncomeSection: React.FC = () => {
  const {
    incomes,
    totalIncome,
    totalSpent,
    netCashflow,
    month,
    year,
    addIncome,
    deleteIncome,
  } = useVaulto();

  const [expanded, setExpanded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<IncomeSource>('SALARY');
  const [dateStr, setDateStr] = useState(() => todayDateInput(month, year));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleOpenForm = () => {
    setDateStr(todayDateInput(month, year));
    setError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!title.trim()) {
      setError('Enter a title (e.g. Monthly Salary)');
      return;
    }
    if (!amt || Number.isNaN(amt) || amt <= 0) {
      setError('Enter a valid amount greater than ₹0');
      return;
    }
    const [y, m, d] = dateStr.split('-').map(Number);
    const receivedAt =
      y && m && d ? new Date(y, m - 1, d, 12, 0, 0).getTime() : Date.now();
    setSaving(true);
    try {
      await addIncome({
        title: title.trim(),
        amount: amt,
        source,
        receivedAt,
        note: note.trim(),
      });
      setTitle('');
      setAmount('');
      setNote('');
      setShowForm(false);
      setExpanded(true);
    } catch {
      setError('Could not save income entry.');
    } finally {
      setSaving(false);
    }
  };

  const isPositive = netCashflow >= 0;

  return (
    <section className="glass-panel flex flex-col gap-3 rounded-[24px] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-deep-green-container text-deep-green"
            aria-hidden="true"
          >
            <Wallet size={17} strokeWidth={2.2} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-text-primary leading-tight">
              Cashflow &amp; Income
            </h2>
            <p className="text-[11px] font-medium text-text-secondary">
              {incomes.length === 0
                ? 'Track salary & inflows for real net cashflow'
                : `${incomes.length} ${incomes.length === 1 ? 'entry' : 'entries'} this month`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenForm}
            className="inline-flex h-8 items-center gap-1 rounded-xl bg-deep-green px-3 text-xs font-bold text-white transition-colors hover:bg-[#15703e]"
          >
            <Plus size={13} strokeWidth={2.5} />
            <span>Add Income</span>
          </button>
          {incomes.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Collapse income entries' : 'Show income entries'}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant hover:text-text-primary"
            >
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          )}
        </div>
      </div>

      {/* Net cashflow 3-column summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="glass-panel-subtle rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Income</p>
          <p className="mt-0.5 text-sm font-extrabold tabular-nums text-deep-green">
            +{formatRupees(totalIncome)}
          </p>
        </div>
        <div className="glass-panel-subtle rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Expenses</p>
          <p className="mt-0.5 text-sm font-extrabold tabular-nums text-danger">
            −{formatRupees(totalSpent)}
          </p>
        </div>
        <div className="glass-panel-subtle rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Net Flow</p>
          <p
            className={`mt-0.5 flex items-center gap-1 text-sm font-extrabold tabular-nums ${
              isPositive ? 'text-deep-green' : 'text-danger'
            }`}
          >
            {isPositive ? (
              <TrendingUp size={13} className="shrink-0" aria-hidden="true" />
            ) : (
              <TrendingDown size={13} className="shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isPositive ? '+' : '−'}
              {formatRupees(Math.abs(netCashflow))}
            </span>
          </p>
        </div>
      </div>

      {/* Inline income list */}
      {expanded && incomes.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-divider pt-2.5">
          {incomes.map((inc) => (
            <div
              key={inc.id}
              className="glass-panel-subtle flex items-center justify-between gap-2 rounded-xl px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-text-primary">
                  {inc.title}
                </p>
                <p className="text-[11px] text-text-secondary tabular-nums">
                  {INCOME_SOURCES.find((s) => s.id === inc.source)?.label ?? 'Other'} ·{' '}
                  {formatDate(inc.receivedAt)}
                  {inc.note ? ` · ${inc.note}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-extrabold tabular-nums text-deep-green">
                  +{formatRupees(inc.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => deleteIncome(inc.id)}
                  aria-label={`Delete ${inc.title}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary/60 hover:bg-danger-bg hover:text-danger"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Income modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel animate-modal-in flex w-full max-w-md flex-col gap-3.5 rounded-[26px] p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text-primary">Log Income</h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
              >
                <X size={16} />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">Title</span>
              <input
                type="text"
                maxLength={40}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly Salary"
                className="glass-input h-11 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-deep-green"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Amount (₹)
                </span>
                <input
                  type="number"
                  min="1"
                  max="100000000"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="45000"
                  className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-deep-green"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Source
                </span>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as IncomeSource)}
                  className="glass-input h-11 rounded-xl px-3 text-sm font-medium text-text-primary outline-none"
                >
                  {INCOME_SOURCES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">Date</span>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="glass-input h-11 rounded-xl px-3 text-sm text-text-primary outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Note (optional)
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional"
                  className="glass-input h-11 rounded-xl px-3 text-sm text-text-primary outline-none"
                />
              </label>
            </div>

            {error && <p className="text-xs font-semibold text-danger">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="mt-1 h-11 w-full rounded-xl bg-deep-green text-sm font-bold text-white transition-colors hover:bg-[#15703e] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Income'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
