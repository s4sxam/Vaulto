import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Lock,
  Pencil,
  Plus,
  Wallet,
} from 'lucide-react';
import { CategoryChip } from '../components/CategoryChip';
import {
  CategoryIcon,
  CUSTOM_CATEGORY_ICONS,
} from '../components/CategoryIcon';
import { useVaulto } from '../context/VaultoContext';
import { Category, Expense, SpaceType } from '../types/models';
import { MAX_EXPENSE_AMOUNT } from '../utils/constants';
import { formatRupees } from '../utils/formatters';

interface AddExpenseScreenProps {
  onBack: () => void;
  initialAmount?: string;
  initialNote?: string;
  editingExpense?: Expense | null;
}

const AMOUNT_REGEX = /^\d{0,7}(\.\d{0,2})?$/;

function toDateInputValue(epochMs: number): string {
  const d = new Date(epochMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dateInputToEpochMs(value: string): number {
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return Date.now();
  }
  const [y, m, d] = parts;
  const now = new Date();
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).getTime();
}

export const AddExpenseScreen: React.FC<AddExpenseScreenProps> = ({
  onBack,
  initialAmount = '',
  initialNote = '',
  editingExpense = null,
}) => {
  const {
    categories,
    remaining,
    activeSpace,
    month,
    year,
    addExpense,
    updateExpense,
    addCustomCategory,
  } = useVaulto();

  const isEditing = Boolean(editingExpense);

  const defaultDateStr = () => {
    if (editingExpense) return toDateInputValue(editingExpense.date);
    const now = new Date();
    if (now.getMonth() + 1 === month && now.getFullYear() === year) {
      return toDateInputValue(now.getTime());
    }
    return toDateInputValue(new Date(year, month - 1, 1).getTime());
  };

  const [amount, setAmount] = useState(
    editingExpense ? String(editingExpense.amount) : initialAmount
  );
  const [note, setNote] = useState(editingExpense ? editingExpense.note : initialNote);
  const [dateStr, setDateStr] = useState(defaultDateStr);
  const [selCat, setSelCat] = useState<Category | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIconKey, setNewIconKey] = useState('icon:tag');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingExpense || selCat) return;
    const match =
      categories.find((c) => c.id === editingExpense.categoryId) ??
      categories.find((c) => c.name === editingExpense.categoryName) ??
      null;
    if (match) setSelCat(match);
  }, [editingExpense, categories, selCat]);

  const handleAddCategory = async () => {
    if (!newName.trim() || saving) return;
    setSaving(true);
    try {
      const created = await addCustomCategory(newName.trim(), newIconKey);
      if (created) {
        setSelCat(created);
      }
      setNewName('');
      setNewIconKey('icon:tag');
      setShowNew(false);
    } catch {
      setError('Could not save category. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const amt = Number(amount);
    if (!amount || Number.isNaN(amt) || amt <= 0) {
      setError('Enter a valid amount greater than ₹0');
      return;
    }
    if (amt > MAX_EXPENSE_AMOUNT) {
      setError(`Amount cannot exceed ${formatRupees(MAX_EXPENSE_AMOUNT)}`);
      return;
    }
    if (!selCat) {
      setError('Please select a category');
      return;
    }
    const spentAt = dateInputToEpochMs(dateStr);
    setSaving(true);
    try {
      if (editingExpense) {
        await updateExpense(editingExpense, selCat, amt, note.trim(), spentAt);
      } else {
        await addExpense(selCat, amt, note.trim(), spentAt);
      }
      onBack();
    } catch {
      setError('Could not save expense. Please try again.');
      setSaving(false);
    }
  };

  const parsedAmount = Number(amount);
  const effectiveRemaining = editingExpense
    ? remaining + editingExpense.amount
    : remaining;

  return (
    <div className="animate-page-in min-h-screen pb-14">
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-text-primary transition-colors hover:bg-surface-variant focus-visible:outline-2 focus-visible:outline-saffron"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
            <h1 className="text-lg font-bold text-text-primary">
              {isEditing ? 'Edit Expense' : 'Add Expense'}
            </h1>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              activeSpace === SpaceType.FAMILY
                ? 'bg-family-blue/12 text-family-blue'
                : 'bg-personal-purple/12 text-personal-purple'
            }`}
          >
            {activeSpace === SpaceType.FAMILY ? (
              <span className="text-xs leading-none" aria-hidden="true">👨‍👩‍👧‍👦</span>
            ) : (
              <Lock size={12} strokeWidth={2.2} aria-hidden="true" />
            )}
            <span>
              {activeSpace === SpaceType.FAMILY ? 'Family' : 'Personal'}
            </span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pt-5 sm:px-6">
        <form onSubmit={handleSave} className="flex flex-col gap-5">
          {/* Remaining balance card with live preview */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-saffron/20 bg-saffron-container/75 p-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80 text-saffron-dark dark:bg-saffron/20 dark:text-saffron-light"
                aria-hidden="true"
              >
                <Wallet size={19} strokeWidth={2} />
              </span>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-saffron-dark dark:text-saffron-light">
                  Available Balance
                </span>
                {parsedAmount > 0 && (
                  <span className="text-xs font-medium text-saffron-dark/80 dark:text-saffron-light/85 tabular-nums">
                    After {isEditing ? 'update' : 'entry'}:{' '}
                    <strong
                      className={
                        effectiveRemaining - parsedAmount < 0
                          ? 'text-danger'
                          : 'text-deep-green'
                      }
                    >
                      {formatRupees(effectiveRemaining - parsedAmount)}
                    </strong>
                  </span>
                )}
              </div>
            </div>
            <span
              className={`text-xl font-extrabold tabular-nums ${
                remaining < 0 ? 'text-danger' : 'text-deep-green'
              }`}
            >
              {formatRupees(remaining)}
            </span>
          </div>

          {/* Amount + quick INR presets */}
          <div className="flex flex-col gap-2.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text-primary">
                Amount (₹)
              </span>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg font-bold text-text-secondary"
                >
                  ₹
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '' || AMOUNT_REGEX.test(v)) {
                      setAmount(v);
                      setError('');
                    }
                  }}
                  placeholder="0.00"
                  className={`glass-input h-16 w-full rounded-2xl pl-10 pr-4 text-2xl font-extrabold tabular-nums text-text-primary outline-none placeholder:font-semibold placeholder:text-text-secondary/40 ${
                    error ? 'border-danger' : 'focus:border-saffron'
                  }`}
                />
              </div>
            </label>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {[100, 250, 500, 1000, 2000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAmount(String(preset));
                    setError('');
                  }}
                  className={`h-8 shrink-0 rounded-full border px-3.5 text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                    Number(amount) === preset
                      ? 'border-saffron bg-saffron text-white'
                      : 'border-divider bg-card-bg text-text-secondary hover:border-text-secondary/30 hover:text-text-primary'
                  }`}
                >
                  {formatRupees(preset)}
                </button>
              ))}
            </div>
          </div>

          {/* Date & Note */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text-primary">
                Date
              </span>
              <div className="relative">
                <Calendar
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-text-secondary"
                />
                <input
                  type="date"
                  value={dateStr}
                  max="2099-12-31"
                  onChange={(e) => setDateStr(e.target.value)}
                  className="glass-input h-12 w-full rounded-2xl pl-11 pr-3 text-sm font-medium text-text-primary outline-none focus:border-saffron"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text-primary">
                Note (optional)
              </span>
              <div className="relative">
                <Pencil
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-text-secondary"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => {
                    if (e.target.value.length <= 100) setNote(e.target.value);
                  }}
                  placeholder="e.g. Reliance Fresh groceries"
                  className="glass-input h-12 w-full rounded-2xl pl-11 pr-4 text-sm text-text-primary outline-none placeholder:text-text-secondary/60 focus:border-saffron"
                />
              </div>
            </label>
          </div>
          {note.length > 80 && (
            <span
              className={`-mt-3 text-right text-xs tabular-nums ${
                note.length === 100 ? 'text-danger' : 'text-text-secondary'
              }`}
            >
              {note.length}/100
            </span>
          )}

          {/* Category */}
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-text-primary">
              Category
            </span>
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <CategoryChip
                  key={cat.id}
                  icon={
                    <CategoryIcon
                      iconKey={cat.emoji}
                      name={cat.name}
                      size={15}
                    />
                  }
                  name={cat.name}
                  selected={selCat?.id === cat.id}
                  onClick={() => {
                    setSelCat(cat);
                    setError('');
                  }}
                />
              ))}
              <CategoryChip
                icon={<Plus size={15} strokeWidth={2.2} />}
                name="Custom"
                selected={showNew}
                onClick={() => setShowNew((prev) => !prev)}
              />
            </div>
          </div>

          {/* New category icon-picker panel */}
          {showNew && (
            <div className="glass-panel flex flex-col gap-3 rounded-2xl p-4">
              <h2 className="text-sm font-bold text-text-primary">
                Create Custom Category
              </h2>

              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  if (e.target.value.length <= 20) setNewName(e.target.value);
                }}
                placeholder="Category name (e.g. Subscriptions)"
                aria-label="Category name"
                className="glass-input h-11 w-full rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />

              <div className="flex flex-wrap gap-1.5">
                {CUSTOM_CATEGORY_ICONS.map(({ key, label, Icon }) => {
                  const active = newIconKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNewIconKey(key)}
                      title={label}
                      aria-label={label}
                      aria-pressed={active}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                        active
                          ? 'border-saffron bg-saffron text-white'
                          : 'border-divider bg-surface text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <Icon size={17} strokeWidth={2} />
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={!newName.trim() || saving}
                  className="rounded-xl bg-saffron px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-saffron-dark disabled:opacity-50"
                >
                  Add Category
                </button>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="mt-1 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#161729] text-sm font-bold text-white shadow-sm transition-colors hover:bg-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron disabled:opacity-60 dark:bg-saffron dark:hover:bg-saffron-light"
          >
            <Check className="h-4.5 w-4.5" />
            <span>
              {saving
                ? 'Saving...'
                : isEditing
                  ? 'Update Expense'
                  : 'Save Expense'}
            </span>
          </button>
        </form>
      </main>
    </div>
  );
};
