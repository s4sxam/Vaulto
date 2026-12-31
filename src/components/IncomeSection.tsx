import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { Income, IncomeSource } from '../types/models';
import { formatFirestoreActionError, parseDateInputMs } from '../utils/firestoreSanitizers';
import { formatDate, formatRupees, sanitizeNumericInput } from '../utils/formatters';

interface IncomeTemplate {
  id: string;
  title: string;
  amount: number;
  source: IncomeSource;
  note: string;
}

function templatesKey(uid: string): string {
  return `vaulto_income_templates_${uid}`;
}

function loadTemplates(uid?: string | null): IncomeTemplate[] {
  if (!uid) return [];
  try {
    const raw = window.localStorage.getItem(templatesKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).title === 'string' &&
          (item as Record<string, unknown>).title !== '' &&
          typeof (item as Record<string, unknown>).amount === 'number' &&
          Number.isFinite((item as Record<string, unknown>).amount)
      )
      .map((item, idx): IncomeTemplate => {
        const src: IncomeSource =
          item.source === 'SALARY' ||
          item.source === 'FREELANCE' ||
          item.source === 'BUSINESS' ||
          item.source === 'REFUND' ||
          item.source === 'GIFT' ||
          item.source === 'OTHER'
            ? item.source
            : 'OTHER';
        return {
          id: typeof item.id === 'string' && item.id ? item.id : `tpl_${idx}`,
          title: String(item.title).trim().slice(0, 40),
          amount: Number(item.amount),
          source: src,
          note: typeof item.note === 'string' ? item.note.slice(0, 100) : '',
        };
      })
      .filter((t) => t.title.length > 0 && t.amount > 0);
  } catch {
    return [];
  }
}

function saveTemplates(uid: string | null | undefined, list: IncomeTemplate[]): void {
  if (!uid) return;
  try {
    window.localStorage.setItem(templatesKey(uid), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

const INCOME_SOURCES: { id: IncomeSource; label: string }[] = [
  { id: 'SALARY', label: 'Salary' },
  { id: 'FREELANCE', label: 'Freelance' },
  { id: 'BUSINESS', label: 'Business' },
  { id: 'REFUND', label: 'Refund' },
  { id: 'GIFT', label: 'Gift' },
  { id: 'OTHER', label: 'Other' },
];

function toDateInput(epochMs: number): string {
  const safeMs = Number.isFinite(epochMs) && epochMs > 0 ? epochMs : Date.now();
  const d = new Date(safeMs);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function todayDateInput(month: number, year: number): string {
  const now = new Date();
  if (now.getMonth() + 1 === month && now.getFullYear() === year) {
    return toDateInput(now.getTime());
  }
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

export const IncomeSection: React.FC = () => {
  const {
    firebaseUser,
    incomes,
    totalIncome,
    totalSpent,
    netCashflow,
    savingsRate,
    month,
    year,
    addIncome,
    updateIncome,
    deleteIncome,
    showToast,
  } = useVaulto();
  const uid = firebaseUser?.uid ?? null;

  const [expanded, setExpanded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<IncomeSource>('SALARY');
  const [dateStr, setDateStr] = useState(() => todayDateInput(month, year));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templates, setTemplates] = useState<IncomeTemplate[]>(() => loadTemplates(uid));
  const [loggingTplId, setLoggingTplId] = useState<string | null>(null);

  useEffect(() => {
    setTemplates(loadTemplates(uid));
  }, [uid]);

  useEffect(() => {
    if (!showForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowForm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm]);

  const handleOpenCreate = () => {
    setEditingIncome(null);
    setTitle('');
    setAmount('');
    setSource('SALARY');
    setDateStr(todayDateInput(month, year));
    setNote('');
    setSaveAsTemplate(false);
    setError('');
    setShowForm(true);
  };

  const handleOpenEdit = (inc: Income) => {
    setEditingIncome(inc);
    setTitle(inc.title);
    setAmount(String(inc.amount));
    setSource(inc.source);
    setDateStr(toDateInput(inc.receivedAt));
    setNote(inc.note);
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
    const receivedAt = parseDateInputMs(dateStr);
    if (receivedAt === null) {
      setError('Enter a valid date between 2000 and 2099');
      return;
    }
    setSaving(true);
    try {
      if (editingIncome) {
        await updateIncome(editingIncome.id, {
          title: title.trim(),
          amount: amt,
          source,
          receivedAt,
          note: note.trim(),
        });
      } else {
        await addIncome({
          title: title.trim(),
          amount: amt,
          source,
          receivedAt,
          note: note.trim(),
        });
        if (saveAsTemplate) {
          const next: IncomeTemplate[] = [
            ...templates.filter(
              (t) => t.title.toLowerCase() !== title.trim().toLowerCase()
            ),
            {
              id: `tpl_${Date.now()}`,
              title: title.trim().slice(0, 40),
              amount: amt,
              source,
              note: note.trim().slice(0, 100),
            },
          ];
          setTemplates(next);
          saveTemplates(uid, next);
        }
      }
      setEditingIncome(null);
      setTitle('');
      setAmount('');
      setNote('');
      setSaveAsTemplate(false);
      setShowForm(false);
      setExpanded(true);
    } catch (err) {
      setError(formatFirestoreActionError(err, 'Could not save income entry.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogTemplate = async (tpl: IncomeTemplate) => {
    setLoggingTplId(tpl.id);
    try {
      const receivedAt = parseDateInputMs(todayDateInput(month, year)) ?? Date.now();
      await addIncome({
        title: tpl.title,
        amount: tpl.amount,
        source: tpl.source,
        receivedAt,
        note: tpl.note,
      });
      setExpanded(true);
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not log recurring income.'), 'warning');
    } finally {
      setLoggingTplId(null);
    }
  };

  const handleDeleteTemplate = (id: string) => {
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    saveTemplates(uid, next);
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
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-text-primary leading-tight">
                Cashflow &amp; Income
              </h2>
              {savingsRate !== null && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                    savingsRate >= 20
                      ? 'bg-deep-green-container text-deep-green'
                      : savingsRate >= 0
                      ? 'bg-saffron-container text-saffron-dark dark:text-saffron-light'
                      : 'bg-danger-bg text-danger'
                  }`}
                >
                  {savingsRate >= 0 ? `${savingsRate}% saved` : `${Math.abs(savingsRate)}% deficit`}
                </span>
              )}
            </div>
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
            onClick={handleOpenCreate}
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
          <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-deep-green">
            +{formatRupees(totalIncome)}
          </p>
        </div>
        <div className="glass-panel-subtle rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Expenses</p>
          <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-danger">
            −{formatRupees(totalSpent)}
          </p>
        </div>
        <div className="glass-panel-subtle rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Net Flow</p>
          <p
            className={`privacy-amt mt-0.5 flex items-center gap-1 text-sm font-extrabold tabular-nums ${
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

      {/* Recurring income templates (one-tap log per month) */}
      {templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-divider pt-2.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-secondary">
            <Repeat size={11} aria-hidden="true" />
            <span>Recurring:</span>
          </span>
          {templates.map((tpl) => {
            const alreadyLogged = incomes.some(
              (inc) => inc.title.toLowerCase() === tpl.title.toLowerCase()
            );
            return (
              <div
                key={tpl.id}
                className="glass-panel-subtle inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-[11px]"
              >
                <span className="font-semibold text-text-primary">{tpl.title}</span>
                <span className="privacy-amt font-bold tabular-nums text-deep-green">
                  {formatRupees(tpl.amount)}
                </span>
                {alreadyLogged ? (
                  <span className="rounded bg-deep-green-container px-1.5 py-0.5 text-[10px] font-bold text-deep-green">
                    Logged
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={loggingTplId === tpl.id}
                    onClick={() => void handleLogTemplate(tpl)}
                    className="rounded-md bg-deep-green px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#15703e] disabled:opacity-50"
                  >
                    {loggingTplId === tpl.id ? '...' : 'Log'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(tpl.id)}
                  aria-label={`Remove ${tpl.title} template`}
                  className="text-text-secondary/60 hover:text-danger"
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}
        </div>
      )}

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
              <div className="flex shrink-0 items-center gap-1.5">
                {confirmDeleteId === inc.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg bg-surface-variant px-2 py-1 text-[11px] font-semibold text-text-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void deleteIncome(inc.id).catch((err) =>
                          showToast(
                            formatFirestoreActionError(err, 'Could not delete income.'),
                            'warning'
                          )
                        );
                        setConfirmDeleteId(null);
                      }}
                      className="rounded-lg bg-danger px-2 py-1 text-[11px] font-bold text-white"
                    >
                      Delete
                    </button>
                  </>
                ) : (
                  <>
                    <span className="privacy-amt text-xs font-extrabold tabular-nums text-deep-green">
                      +{formatRupees(inc.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(inc)}
                      aria-label={`Edit ${inc.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary/60 hover:bg-saffron-container hover:text-saffron-dark"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(inc.id)}
                      aria-label={`Delete ${inc.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary/60 hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Income modal rendered via portal so parent card transforms never clip fixed overlay */}
      {showForm &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
            onClick={() => setShowForm(false)}
            role="dialog"
            aria-modal="true"
            aria-label={editingIncome ? 'Edit Income' : 'Log Income'}
          >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel animate-modal-in flex w-full max-w-md flex-col gap-3.5 rounded-[26px] p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text-primary">
                {editingIncome ? 'Edit Income' : 'Log Income'}
              </h3>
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
                autoFocus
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
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) =>
                    setAmount(
                      sanitizeNumericInput(e.target.value, {
                        allowDecimal: true,
                        maxDigits: 9,
                      })
                    )
                  }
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
                  min="2000-01-01"
                  max="2099-12-31"
                  value={dateStr}
                  onChange={(e) => {
                    setDateStr(e.target.value);
                    setError('');
                  }}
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

            {!editingIncome && (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-deep-green-container/40 px-3 py-2 text-xs font-semibold text-text-primary">
                <input
                  type="checkbox"
                  checked={saveAsTemplate}
                  onChange={(e) => setSaveAsTemplate(e.target.checked)}
                  className="h-4 w-4 accent-deep-green"
                />
                <Repeat size={13} className="text-deep-green" aria-hidden="true" />
                <span>Save as recurring template for one-tap logging next month</span>
              </label>
            )}

            {error && <p className="text-xs font-semibold text-danger">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="mt-1 h-11 w-full rounded-xl bg-deep-green text-sm font-bold text-white transition-colors hover:bg-[#15703e] disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : editingIncome
                ? 'Update Income'
                : 'Save Income'}
            </button>
          </form>
        </div>,
          document.body
        )}
    </section>
  );
};
