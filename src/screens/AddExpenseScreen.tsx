import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Lock,
  Pencil,
  Plus,
  Sparkles,
  Split,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { CategoryChip } from '../components/CategoryChip';
import {
  CategoryIcon,
  CUSTOM_CATEGORY_ICONS,
} from '../components/CategoryIcon';
import { LiquidButton } from '../components/LiquidButton';
import { QuickTemplatesBar } from '../components/QuickTemplatesBar';
import { SmoothAccordion } from '../components/SmoothAccordion';
import { useVaulto } from '../context/VaultoContext';
import { guessCategoryFromMerchant } from '../domain/csvImport';
import { formatCalendarDate } from '../domain/dates';
import {
  computePersonSplits,
  SplitAllocationMode,
  SplitDraftParticipant,
} from '../domain/expenseSplit';
import { learnMerchantRule, matchMerchantRule, readMerchantRules } from '../domain/merchantRules';
import { formatMoneyExact, sumAmounts, toMinorUnits } from '../domain/money';
import { parseQuickEntry } from '../domain/quickEntry';
import { Category, Expense, ExpenseTemplate, PaymentMethod, SpaceType } from '../types/models';
import { MAX_EXPENSE_AMOUNT, PAYMENT_METHODS } from '../utils/constants';
import { formatFirestoreActionError, parseDateInputMs } from '../utils/firestoreSanitizers';
import { formatRupees } from '../utils/formatters';

interface AddExpenseScreenProps {
  onBack: () => void;
  initialAmount?: string;
  initialNote?: string;
  initialCategoryId?: string;
  initialPaymentMethod?: PaymentMethod;
  initialDateStr?: string;
  editingExpense?: Expense | null;
}

const AMOUNT_REGEX = /^\d{0,7}(\.\d{0,2})?$/;

function toDateInputValue(epochMs: number): string {
  return formatCalendarDate(epochMs);
}

function dateInputToEpochMs(value: string): number | null {
  const now = new Date();
  return parseDateInputMs(value, now.getHours(), now.getMinutes(), now.getSeconds());
}

export const AddExpenseScreen: React.FC<AddExpenseScreenProps> = ({
  onBack,
  initialAmount = '',
  initialNote = '',
  initialCategoryId,
  initialPaymentMethod,
  initialDateStr,
  editingExpense = null,
}) => {
  const {
    profile,
    family,
    memberPublicProfiles,
    categories,
    templates,
    remaining,
    activeSpace,
    month,
    year,
    addExpense,
    addSplit,
    addSplitExpensesBatch,
    updateExpense,
    addCustomCategory,
    addTemplate,
    deleteTemplate,
    showToast,
  } = useVaulto();

  const isEditing = Boolean(editingExpense);

  const defaultDateStr = () => {
    if (editingExpense) return toDateInputValue(editingExpense.date);
    if (initialDateStr && /^\d{4}-\d{2}-\d{2}$/.test(initialDateStr)) {
      return initialDateStr;
    }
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingExpense?.paymentMethod ?? initialPaymentMethod ?? 'UPI'
  );
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [templateLabel, setTemplateLabel] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIconKey, setNewIconKey] = useState('icon:tag');
  const [splitMode, setSplitMode] = useState(false);
  const [splitLines, setSplitLines] = useState<
    { id: string; categoryId: string; amount: string }[]
  >([
    { id: 's1', categoryId: '', amount: '' },
    { id: 's2', categoryId: '', amount: '' },
  ]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [showQuickBar, setShowQuickBar] = useState(false);

  // Split with People state
  const [splitPeopleMode, setSplitPeopleMode] = useState(false);
  const [splitAllocMode, setSplitAllocMode] = useState<SplitAllocationMode>('EQUAL');
  const [logOnlyMyShare, setLogOnlyMyShare] = useState(false);
  const [peopleList, setPeopleList] = useState<SplitDraftParticipant[]>(() => [
    { id: 'self', name: profile?.name || 'You', value: '', isSelf: true },
    { id: 'p2', name: '', value: '' },
  ]);

  const suggestedFamilyNames = family
    ? family.members
        .filter((mUid) => mUid !== profile?.uid)
        .map(
          (mUid) =>
            memberPublicProfiles[mUid]?.name ||
            family.memberProfiles?.[mUid]?.name ||
            ''
        )
        .filter(Boolean)
    : [];

  const peopleSplitResult = computePersonSplits(
    Number(amount) || 0,
    peopleList,
    splitAllocMode
  );

  useEffect(() => {
    if (selCat) return;
    if (editingExpense) {
      const match =
        categories.find((c) => c.id === editingExpense.categoryId) ??
        categories.find((c) => c.name === editingExpense.categoryName) ??
        null;
      if (match) setSelCat(match);
      return;
    }
    if (initialCategoryId) {
      const match = categories.find((c) => c.id === initialCategoryId) ?? null;
      if (match) setSelCat(match);
    }
  }, [editingExpense, initialCategoryId, categories, selCat]);

  const applyTemplate = (tpl: ExpenseTemplate) => {
    setAmount(String(tpl.amount));
    setNote(tpl.note);
    setPaymentMethod(tpl.paymentMethod);
    const match =
      categories.find((c) => c.id === tpl.categoryId) ??
      categories.find((c) => c.name === tpl.categoryName) ??
      null;
    if (match) setSelCat(match);
    setSplitMode(false);
    setError('');
  };

  const applyQuickParse = () => {
    const parsed = parseQuickEntry(quickInput);
    if (!parsed) {
      setQuickFeedback('Could not find an amount. Try "Coffee 180 UPI" or paste a bank debit SMS.');
      return;
    }
    setAmount(String(parsed.amount));
    if (parsed.note) setNote(parsed.note);
    if (parsed.paymentMethod) setPaymentMethod(parsed.paymentMethod);
    if (parsed.dateStr) setDateStr(parsed.dateStr);

    const hintText = `${parsed.note} ${quickInput}`;
    const learned = matchMerchantRule(hintText, readMerchantRules());
    const guessedName = learned?.categoryName ?? guessCategoryFromMerchant(hintText, categories);
    const matchedCat = categories.find(
      (c) => c.name.toLowerCase() === guessedName.toLowerCase()
    );
    if (matchedCat) setSelCat(matchedCat);
    if (!parsed.paymentMethod && learned?.paymentMethod) {
      setPaymentMethod(learned.paymentMethod);
    }

    setError('');
    setQuickFeedback(
      `Filled ${formatRupees(parsed.amount)}${parsed.note ? ` · ${parsed.note}` : ''}${matchedCat ? ` · ${matchedCat.name}` : ''}`
    );
    setQuickInput('');
    setShowQuickBar(false);
  };

  const handleSaveAsTemplate = async () => {
    const amt = Number(amount);
    if (!selCat || !(amt > 0)) {
      setError('Pick a category and amount before saving as a template');
      return;
    }
    const label = (templateLabel.trim() || note.trim() || selCat.name).slice(0, 32);
    setSaving(true);
    try {
      await addTemplate({
        label,
        categoryId: selCat.id,
        categoryName: selCat.name,
        categoryEmoji: selCat.emoji,
        amount: amt,
        note: note.trim(),
        paymentMethod,
      });
      setTemplateLabel('');
      setShowSaveTemplate(false);
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save template.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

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
    } catch (err) {
      setError(formatFirestoreActionError(err, 'Could not save category. Please try again.'));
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
    const spentAt = dateInputToEpochMs(dateStr);
    if (spentAt === null) {
      setError('Enter a valid date between 2000 and 2099');
      return;
    }

    if (!editingExpense && splitMode) {
      const validLines = splitLines.map((l) => ({
        ...l,
        amt: Number(l.amount) || 0,
        cat: categories.find((c) => c.id === l.categoryId) ?? null,
      }));
      if (validLines.some((l) => !l.cat || l.amt <= 0)) {
        setError('Pick a category and positive amount for each split line');
        return;
      }
      const lineSum = sumAmounts(validLines.map((l) => l.amt));
      if (toMinorUnits(lineSum) !== toMinorUnits(amt)) {
        setError(
          `Split lines sum to ${formatMoneyExact(lineSum)} — must exactly match ${formatMoneyExact(amt)}`
        );
        return;
      }
      setSaving(true);
      try {
        const baseNote = note.trim();
        const taggedNote = baseNote ? `[Split] ${baseNote}` : '[Split expense]';
        await addSplitExpensesBatch(
          validLines.map((l) => ({
            category: l.cat as Category,
            amount: l.amt,
            note: taggedNote.slice(0, 100),
          })),
          spentAt,
          paymentMethod
        );
        onBack();
      } catch (err) {
        setError(formatFirestoreActionError(err, 'Could not save split expenses. Please try again.'));
        setSaving(false);
      }
      return;
    }

    if (!selCat) {
      setError('Please select a category');
      return;
    }

    if (!editingExpense && splitPeopleMode) {
      if (!peopleSplitResult.valid) {
        setError(peopleSplitResult.error || 'Check your split shares before saving');
        return;
      }
      const amountToLog = logOnlyMyShare ? peopleSplitResult.myShare : amt;
      if (!(amountToLog > 0)) {
        setError('Your share must be greater than ₹0 to log');
        return;
      }
      setSaving(true);
      try {
        const others = peopleSplitResult.splits.filter((s) => !s.isSelf);
        const splitTitle = (note.trim() || selCat.name).slice(0, 50);
        const noteTag = note.trim()
          ? `${note.trim()} [Split w/ ${others.length}]`
          : `Split w/ ${others.map((o) => o.name).join(', ')}`;
        await addExpense(
          selCat,
          amountToLog,
          noteTag.slice(0, 100),
          spentAt,
          paymentMethod
        );
        await addSplit({
          title: splitTitle,
          totalAmount: amt,
          paidBy: profile?.name || 'You',
          participants: peopleSplitResult.splits.map((s) => ({
            name: s.name,
            share: s.share,
            settled: s.isSelf,
          })),
        });
        if (note.trim()) {
          learnMerchantRule(note.trim(), selCat.name, paymentMethod);
        }
        onBack();
      } catch (err) {
        setError(
          formatFirestoreActionError(err, 'Could not save split expense. Please try again.')
        );
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    try {
      if (editingExpense) {
        await updateExpense(
          editingExpense,
          selCat,
          amt,
          note.trim(),
          spentAt,
          paymentMethod
        );
      } else {
        await addExpense(selCat, amt, note.trim(), spentAt, paymentMethod);
      }
      if (note.trim()) {
        learnMerchantRule(note.trim(), selCat.name, paymentMethod);
      }
      onBack();
    } catch (err) {
      setError(formatFirestoreActionError(err, 'Could not save expense. Please try again.'));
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
              className={`privacy-amt text-xl font-extrabold tabular-nums ${
                remaining < 0 ? 'text-danger' : 'text-deep-green'
              }`}
            >
              {formatRupees(remaining)}
            </span>
          </div>

          {!isEditing && templates.length > 0 && (
            <QuickTemplatesBar
              templates={templates}
              onUseTemplate={applyTemplate}
              onDeleteTemplate={(id) =>
                void deleteTemplate(id).catch((err) =>
                  showToast(formatFirestoreActionError(err, 'Could not remove template.'), 'warning')
                )
              }
            />
          )}

          {!isEditing && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickBar((p) => !p);
                    setQuickFeedback(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                    showQuickBar
                      ? 'bg-saffron-container text-saffron-dark dark:text-saffron-light'
                      : 'glass-panel text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Sparkles size={13} className="text-saffron" />
                  <span>Paste SMS or Quick Line</span>
                </button>
                {quickFeedback && !showQuickBar && (
                  <span className="truncate text-[11px] font-semibold text-deep-green">
                    {quickFeedback}
                  </span>
                )}
              </div>

              <SmoothAccordion open={showQuickBar}>
                <div className="glass-panel flex flex-col gap-2 rounded-2xl p-3">
                  <textarea
                    rows={2}
                    value={quickInput}
                    onChange={(e) => {
                      setQuickInput(e.target.value);
                      if (quickFeedback) setQuickFeedback(null);
                    }}
                    placeholder='e.g. "Coffee 180 UPI" or paste "Rs.450 debited to SWIGGY via UPI"'
                    className="glass-input w-full resize-none rounded-xl px-3 py-2 text-xs text-text-primary outline-none focus:border-saffron"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-medium text-text-secondary">
                      {quickFeedback || 'Parsed locally on this device — nothing sent externally.'}
                    </span>
                    <button
                      type="button"
                      onClick={applyQuickParse}
                      disabled={!quickInput.trim()}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-saffron px-3 text-xs font-bold text-white hover:bg-saffron-dark disabled:opacity-45"
                    >
                      <Check size={12} />
                      <span>Auto-fill</span>
                    </button>
                  </div>
                </div>
              </SmoothAccordion>
            </div>
          )}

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
                  min="2000-01-01"
                  max="2099-12-31"
                  onChange={(e) => {
                    setDateStr(e.target.value);
                    setError('');
                  }}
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

          {/* Payment Method */}
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-text-primary">
              Payment Method
            </span>
            <div className="grid grid-cols-4 gap-2">
              {PAYMENT_METHODS.map((m) => {
                const selected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex h-10 items-center justify-center rounded-xl border text-xs font-bold transition-all ${
                      selected
                        ? 'border-transparent text-white shadow-sm'
                        : 'glass-panel-subtle border-divider text-text-secondary hover:text-text-primary'
                    }`}
                    style={selected ? { backgroundColor: m.color } : undefined}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category (single or split across multiple categories) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-text-primary">
                Category
              </span>
              {!isEditing && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSplitPeopleMode((prev) => !prev);
                      setSplitMode(false);
                      setError('');
                    }}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                      splitPeopleMode
                        ? 'bg-family-blue text-white'
                        : 'bg-surface-variant text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Users size={12} />
                    <span>{splitPeopleMode ? 'Splitting' : 'Split w/ People'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMode((prev) => !prev);
                      setSplitPeopleMode(false);
                      setError('');
                    }}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                      splitMode
                        ? 'bg-saffron text-white'
                        : 'bg-surface-variant text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Split size={12} />
                    <span>{splitMode ? 'Single' : 'Split Cats'}</span>
                  </button>
                </div>
              )}
            </div>

            {!isEditing && (
              <SmoothAccordion open={splitPeopleMode}>
                <div className="glass-panel mb-2 flex flex-col gap-3 rounded-2xl p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-text-primary">
                      Split with People
                    </span>
                    <div className="flex items-center gap-1 rounded-lg bg-surface-variant p-0.5">
                      {(
                        [
                          ['EQUAL', 'Equal'],
                          ['EXACT', '₹ Exact'],
                          ['PERCENT', '% Pct'],
                        ] as const
                      ).map(([modeKey, label]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => setSplitAllocMode(modeKey)}
                          className={`h-6 cursor-pointer rounded-md px-2 text-[11px] font-bold transition-colors ${
                            splitAllocMode === modeKey
                              ? 'bg-[#141527] text-white dark:bg-saffron'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {suggestedFamilyNames.length > 0 && (
                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                      <span className="shrink-0 text-[10px] font-semibold text-text-secondary">
                        Family:
                      </span>
                      {suggestedFamilyNames.map((fname) => (
                        <button
                          key={fname}
                          type="button"
                          onClick={() =>
                            setPeopleList((prev) => {
                              const emptyIdx = prev.findIndex((p) => !p.name.trim());
                              if (emptyIdx >= 0) {
                                return prev.map((p, idx) =>
                                  idx === emptyIdx ? { ...p, name: fname } : p
                                );
                              }
                              if (prev.some((p) => p.name.toLowerCase() === fname.toLowerCase())) {
                                return prev;
                              }
                              return [...prev, { id: `p_${Date.now()}_${fname}`, name: fname, value: '' }];
                            })
                          }
                          className="glass-panel-subtle shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-family-blue hover:bg-family-blue/12"
                        >
                          + {fname}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    {peopleList.map((person, idx) => {
                      const computedShare =
                        peopleSplitResult.splits.find((s) => s.id === person.id)?.share ?? 0;
                      return (
                        <div key={person.id} className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={28}
                            value={person.name}
                            onChange={(e) =>
                              setPeopleList((prev) =>
                                prev.map((p) =>
                                  p.id === person.id ? { ...p, name: e.target.value } : p
                                )
                              )
                            }
                            placeholder={person.isSelf ? 'You' : `Person ${idx + 1}`}
                            className="glass-input h-9 min-w-0 flex-1 rounded-xl px-3 text-xs font-semibold text-text-primary outline-none focus:border-family-blue"
                          />
                          {splitAllocMode === 'EQUAL' ? (
                            <span className="min-w-[66px] text-right text-xs font-bold tabular-nums text-text-secondary">
                              {formatRupees(computedShare)}
                            </span>
                          ) : (
                            <input
                              type="text"
                              inputMode="decimal"
                              value={person.value}
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v === '' || AMOUNT_REGEX.test(v)) {
                                  setPeopleList((prev) =>
                                    prev.map((p) =>
                                      p.id === person.id ? { ...p, value: v } : p
                                    )
                                  );
                                }
                              }}
                              placeholder={splitAllocMode === 'PERCENT' ? '%' : '₹'}
                              className="glass-input h-9 w-20 shrink-0 rounded-xl px-2.5 text-right text-xs font-bold tabular-nums text-text-primary outline-none focus:border-family-blue"
                            />
                          )}
                          {!person.isSelf && peopleList.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPeopleList((prev) => prev.filter((p) => p.id !== person.id))
                              }
                              aria-label="Remove person"
                              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      disabled={peopleList.length >= 8}
                      onClick={() =>
                        setPeopleList((prev) => [
                          ...prev,
                          { id: `p_${Date.now()}`, name: '', value: '' },
                        ])
                      }
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-surface-variant px-2.5 font-semibold text-text-primary hover:bg-divider disabled:opacity-40"
                    >
                      <Plus size={12} />
                      <span>Add Person</span>
                    </button>
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        peopleSplitResult.valid ? 'text-deep-green' : 'text-saffron-dark dark:text-saffron-light'
                      }`}
                    >
                      {peopleSplitResult.valid
                        ? `Your share: ${formatRupees(peopleSplitResult.myShare)}`
                        : peopleSplitResult.error}
                    </span>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 border-t border-divider/60 pt-2 text-[11px] font-medium text-text-secondary">
                    <input
                      type="checkbox"
                      checked={logOnlyMyShare}
                      onChange={(e) => setLogOnlyMyShare(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#3A86FF]"
                    />
                    <span>Log only my share in budget (still records full split in Split History)</span>
                  </label>
                </div>
              </SmoothAccordion>
            )}

            {!isEditing && splitMode ? (
              <div className="glass-panel flex flex-col gap-2.5 rounded-2xl p-3.5">
                {splitLines.map((line, idx) => (
                  <div key={line.id} className="flex items-center gap-2">
                    <select
                      value={line.categoryId}
                      onChange={(e) =>
                        setSplitLines((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, categoryId: e.target.value } : l
                          )
                        )
                      }
                      aria-label={`Split line ${idx + 1} category`}
                      className="glass-input h-10 flex-1 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none"
                    >
                      <option value="">Choose category...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={line.amount}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === '' || AMOUNT_REGEX.test(v)) {
                          setSplitLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id ? { ...l, amount: v } : l
                            )
                          );
                        }
                      }}
                      placeholder="₹0"
                      aria-label={`Split line ${idx + 1} amount`}
                      className="glass-input h-10 w-24 shrink-0 rounded-xl px-2.5 text-xs font-bold tabular-nums text-text-primary outline-none"
                    />
                    {splitLines.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSplitLines((prev) => prev.filter((l) => l.id !== line.id))
                        }
                        aria-label="Remove split line"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}

                {(() => {
                  const sum = splitLines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
                  const diff = (Number(amount) || 0) - sum;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <button
                        type="button"
                        disabled={splitLines.length >= 4}
                        onClick={() =>
                          setSplitLines((prev) => [
                            ...prev,
                            { id: `s_${Date.now()}`, categoryId: '', amount: '' },
                          ])
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-divider bg-card-bg px-2.5 font-bold text-text-primary hover:bg-surface-variant disabled:opacity-40"
                      >
                        <Plus size={12} />
                        <span>Add Line</span>
                      </button>
                      <span
                        className={`font-bold tabular-nums ${
                          Math.abs(diff) <= 0.5 && sum > 0
                            ? 'text-deep-green'
                            : 'text-text-secondary'
                        }`}
                      >
                        {Math.abs(diff) <= 0.5 && sum > 0
                          ? 'Balanced'
                          : diff > 0
                          ? `${formatRupees(diff)} left to assign`
                          : `${formatRupees(-diff)} over total`}
                      </span>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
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
            )}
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

          <LiquidButton
            type="submit"
            variant="primary"
            disabled={saving}
            className="mt-1 h-13 w-full rounded-2xl text-sm"
          >
            <Check className="h-4.5 w-4.5 transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110" />
            <span>
              {saving
                ? 'Saving...'
                : isEditing
                  ? 'Update Expense'
                  : 'Save Expense'}
            </span>
          </LiquidButton>

          {!isEditing && !splitMode && (
            <div className="flex flex-col gap-2">
              {showSaveTemplate ? (
                <div className="glass-panel flex items-center gap-2 rounded-2xl p-2.5">
                  <input
                    type="text"
                    maxLength={32}
                    value={templateLabel}
                    onChange={(e) => setTemplateLabel(e.target.value)}
                    placeholder="Template name (e.g. Morning Coffee)"
                    className="glass-input h-9 min-w-0 flex-1 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-saffron"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveAsTemplate()}
                    className="h-9 shrink-0 rounded-xl bg-saffron px-3 text-xs font-bold text-white hover:bg-saffron-dark disabled:opacity-50"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSaveTemplate(false)}
                    className="h-9 shrink-0 rounded-xl bg-surface-variant px-2.5 text-xs font-semibold text-text-secondary"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSaveTemplate(true)}
                  className="glass-panel-subtle h-10 w-full rounded-2xl text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-variant hover:text-text-primary"
                >
                  Save as Quick Template
                </button>
              )}
            </div>
          )}
        </form>
      </main>
    </div>
  );
};
