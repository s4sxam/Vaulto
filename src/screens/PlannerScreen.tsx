import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  Repeat,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatedSegmentedTabs } from '../components/AnimatedSegmentedTabs';
import { CategoryIconBox } from '../components/CategoryIcon';
import { LiquidButton } from '../components/LiquidButton';
import { ReceiptVaultPanel } from '../components/ReceiptVaultPanel';
import { SpaceMonthControls } from '../components/SpaceMonthControls';
import { SubscriptionsPanel } from '../components/SubscriptionsPanel';
import { TripsPanel } from '../components/TripsPanel';
import { VaultsPanel } from '../components/VaultsPanel';
import { useVaulto } from '../context/VaultoContext';
import {
  FuturePlan,
  PlanPriority,
  Reminder,
  ReminderFrequency,
} from '../types/models';
import { sumAmounts } from '../domain/money';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatRupees, sanitizeNumericInput } from '../utils/formatters';
import {
  getReminderMonthlyEquivalent,
  getReminderStatus,
} from '../utils/reminderStatus';

type PlannerTab = 'reminders' | 'vaults' | 'plans' | 'trips' | 'receipts';
type PlanFilter = 'active' | 'high' | 'purchased' | 'all';

const REMINDER_TEMPLATES = [
  { title: 'House Rent', amount: '12000', dueDay: '5', categoryName: 'Bills', categoryEmoji: 'icon:bolt' },
  { title: 'Electricity Bill', amount: '1800', dueDay: '12', categoryName: 'Bills', categoryEmoji: 'icon:bolt' },
  { title: 'WiFi & Fiber', amount: '799', dueDay: '15', categoryName: 'Bills', categoryEmoji: 'icon:bolt' },
  { title: 'SIP Investment', amount: '5000', dueDay: '10', categoryName: 'Other', categoryEmoji: 'icon:tag' },
  { title: 'Gym Membership', amount: '1200', dueDay: '1', categoryName: 'Health', categoryEmoji: 'icon:health' },
];

const PLAN_TEMPLATES = [
  { title: 'New Smartphone', target: '45000', monthly: '5000', categoryName: 'Shopping', categoryEmoji: 'icon:shopping' },
  { title: 'Laptop Upgrade', target: '75000', monthly: '7500', categoryName: 'Shopping', categoryEmoji: 'icon:shopping' },
  { title: 'Weekend Trip', target: '18000', monthly: '3000', categoryName: 'Transport', categoryEmoji: 'icon:transport' },
  { title: 'Emergency Fund', target: '100000', monthly: '8000', categoryName: 'Other', categoryEmoji: 'icon:tag' },
];

export const PlannerScreen: React.FC = () => {
  const {
    reminders,
    plans,
    vaults,
    trips,
    receipts,
    categories,
    remaining,
    currentBudget,
    pendingPlannerTab,
    setPendingPlannerTab,
    addReminder,
    updateReminder,
    toggleReminderPaid,
    deleteReminder,
    addPlan,
    updatePlan,
    contributePlan,
    purchasePlan,
    deletePlan,
    showToast,
  } = useVaulto();

  const [tab, setTab] = useState<PlannerTab>('reminders');
  const [billView, setBillView] = useState<'all' | 'subscriptions'>('all');
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [showAddVault, setShowAddVault] = useState(false);
  const [showAddPlan, setShowAddPlan] = useState(false);
  const [showAddTrip, setShowAddTrip] = useState(false);
  const [showAddReceipt, setShowAddReceipt] = useState(false);
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [planFilter, setPlanFilter] = useState<PlanFilter>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (pendingPlannerTab) {
      setTab(pendingPlannerTab);
      setPendingPlannerTab(null);
    }
  }, [pendingPlannerTab, setPendingPlannerTab]);

  // Add Reminder form
  const [rTitle, setRTitle] = useState('');
  const [rAmount, setRAmount] = useState('');
  const [rDueDay, setRDueDay] = useState('5');
  const [rFreq, setRFreq] = useState<ReminderFrequency>('MONTHLY');
  const [rCategory, setRCategory] = useState('Bills');
  const [rNote, setRNote] = useState('');

  // Add Plan form
  const [pTitle, setPTitle] = useState('');
  const [pTarget, setPTarget] = useState('');
  const [pSaved, setPSaved] = useState('0');
  const [pMonthly, setPMonthly] = useState('');
  const [pPriority, setPPriority] = useState<PlanPriority>('MEDIUM');
  const [pDate, setPDate] = useState('');
  const [pCategory, setPCategory] = useState('Shopping');
  const [pNote, setPNote] = useState('');

  const reminderSummary = useMemo(() => {
    const now = new Date();
    const monthlyEquivList: number[] = [];
    const unpaidList: number[] = [];
    let dueSoonCount = 0;
    for (const r of reminders) {
      monthlyEquivList.push(getReminderMonthlyEquivalent(r));
      const st = getReminderStatus(r, now);
      if (!st.isPaid && !st.isSkipped) {
        unpaidList.push(r.amount);
        if (st.state === 'overdue' || st.state === 'today' || st.state === 'soon') {
          dueSoonCount += 1;
        }
      }
    }
    return {
      totalMonthly: sumAmounts(monthlyEquivList),
      unpaidAmount: sumAmounts(unpaidList),
      dueSoonCount,
    };
  }, [reminders]);

  const planSummary = useMemo(() => {
    const active = plans.filter((p) => !p.purchased);
    const totalTarget = active.reduce((s, p) => s + p.targetAmount, 0);
    const totalSaved = active.reduce((s, p) => s + p.savedAmount, 0);
    const totalMonthlyCommit = active.reduce((s, p) => s + p.monthlySave, 0);
    return {
      activeCount: active.length,
      totalTarget,
      totalSaved,
      totalMonthlyCommit,
      overallPct: totalTarget > 0 ? Math.min((totalSaved / totalTarget) * 100, 100) : 0,
    };
  }, [plans]);

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      if (planFilter === 'active') return !p.purchased;
      if (planFilter === 'high') return !p.purchased && p.priority === 'HIGH';
      if (planFilter === 'purchased') return p.purchased;
      return true;
    });
  }, [plans, planFilter]);

  const resetReminderForm = () => {
    setEditingReminderId(null);
    setRTitle('');
    setRAmount('');
    setRDueDay('5');
    setRFreq('MONTHLY');
    setRCategory('Bills');
    setRNote('');
    setShowAddReminder(false);
  };

  const openEditReminder = (r: Reminder) => {
    setEditingReminderId(r.id);
    setRTitle(r.title);
    setRAmount(String(r.amount));
    setRDueDay(String(r.dueDay));
    setRFreq(r.frequency);
    setRCategory(r.categoryName);
    setRNote(r.note);
    setShowAddReminder(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetPlanForm = () => {
    setEditingPlanId(null);
    setPTitle('');
    setPTarget('');
    setPSaved('0');
    setPMonthly('');
    setPPriority('MEDIUM');
    setPDate('');
    setPCategory('Shopping');
    setPNote('');
    setShowAddPlan(false);
  };

  const openEditPlan = (p: FuturePlan) => {
    setEditingPlanId(p.id);
    setPTitle(p.title);
    setPTarget(String(p.targetAmount));
    setPSaved(String(p.savedAmount));
    setPMonthly(p.monthlySave > 0 ? String(p.monthlySave) : '');
    setPPriority(p.priority);
    setPDate(p.targetDate);
    setPCategory(p.categoryName);
    setPNote(p.note);
    setShowAddPlan(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(rAmount);
    const day = Number(rDueDay);
    if (!rTitle.trim() || !amt || amt <= 0 || day < 1 || day > 31) return;

    const matched = categories.find((c) => c.name === rCategory);
    const payload = {
      title: rTitle.trim(),
      amount: amt,
      dueDay: day,
      frequency: rFreq,
      categoryName: matched?.name || rCategory,
      categoryEmoji: matched?.emoji || 'icon:bolt',
      note: rNote.trim(),
    };
    setSaving(true);
    try {
      if (editingReminderId) {
        await updateReminder(editingReminderId, payload);
      } else {
        await addReminder(payload);
      }
      resetReminderForm();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save reminder.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(pTarget);
    if (!pTitle.trim() || !target || target <= 0) return;

    const matched = categories.find((c) => c.name === pCategory);
    const payload = {
      title: pTitle.trim(),
      targetAmount: target,
      savedAmount: Number(pSaved) || 0,
      monthlySave: Number(pMonthly) || 0,
      priority: pPriority,
      targetDate: pDate,
      categoryName: matched?.name || pCategory,
      categoryEmoji: matched?.emoji || 'icon:shopping',
      note: pNote.trim(),
    };
    setSaving(true);
    try {
      if (editingPlanId) {
        await updatePlan(editingPlanId, payload);
      } else {
        await addPlan(payload);
      }
      resetPlanForm();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save plan.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Action failed. Please try again.'), 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const getEtaText = (plan: FuturePlan): string => {
    const left = Math.max(plan.targetAmount - plan.savedAmount, 0);
    if (left === 0) return 'Ready to buy';
    if (plan.monthlySave <= 0) return 'Set monthly save';
    const months = Math.ceil(left / plan.monthlySave);
    const eta = new Date();
    eta.setMonth(eta.getMonth() + months);
    const label = eta.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    return `${months} mo · ${label}`;
  };

  const fitsBudget =
    currentBudget > 0 && planSummary.totalMonthlyCommit > 0
      ? planSummary.totalMonthlyCommit <= Math.max(remaining, 0)
      : null;

  return (
    <div className="animate-page-in min-h-screen pb-28">
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-text-primary leading-tight">
              Plans &amp; Vaults
            </h1>
            <p className="text-xs font-medium text-text-secondary">
              Track bills, goal buckets, and future purchases
            </p>
          </div>
          <LiquidButton
            variant="primary"
            onClick={() => {
              if (tab === 'reminders') {
                if (showAddReminder) resetReminderForm();
                else setShowAddReminder(true);
              } else if (tab === 'vaults') {
                setShowAddVault((prev) => !prev);
              } else if (tab === 'trips') {
                setShowAddTrip((prev) => !prev);
              } else if (tab === 'receipts') {
                setShowAddReceipt((prev) => !prev);
              } else {
                if (showAddPlan) resetPlanForm();
                else setShowAddPlan(true);
              }
            }}
            className="h-9 rounded-xl px-3.5 text-xs"
          >
            {(tab === 'reminders'
              ? showAddReminder
              : tab === 'vaults'
              ? showAddVault
              : tab === 'trips'
              ? showAddTrip
              : tab === 'receipts'
              ? showAddReceipt
              : showAddPlan) ? (
              <>
                <X size={14} />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus size={14} className="transition-transform duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-90" />
                <span>
                  {tab === 'reminders'
                    ? 'New Reminder'
                    : tab === 'vaults'
                    ? 'New Vault'
                    : tab === 'trips'
                    ? 'New Trip'
                    : tab === 'receipts'
                    ? 'Add Receipt'
                    : 'New Plan'}
                </span>
              </>
            )}
          </LiquidButton>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pt-5 sm:px-6">
        <SpaceMonthControls showMonth={false} showSpace />

        {/* Gliding Segmented Tab Switcher (scroll-safe on 390px mobile) */}
        <div className="no-scrollbar overflow-x-auto pb-0.5">
          <AnimatedSegmentedTabs
            ariaLabel="Planner sections"
            activeId={tab}
            onChange={setTab}
            className="min-w-[490px] sm:min-w-0"
            items={[
              {
                id: 'reminders',
                label: `Bills (${reminders.length})`,
                icon: <Bell size={14} strokeWidth={2.2} />,
              },
              {
                id: 'vaults',
                label: `Vaults (${vaults.length})`,
                icon: <PiggyBank size={14} strokeWidth={2.2} />,
              },
              {
                id: 'plans',
                label: `Plans (${planSummary.activeCount})`,
                icon: <ShoppingBag size={14} strokeWidth={2.2} />,
              },
              {
                id: 'trips',
                label: `Trips (${trips.length})`,
                icon: <Plane size={14} strokeWidth={2.2} />,
              },
              {
                id: 'receipts',
                label: `Bills Vault (${receipts.length})`,
                icon: <FileText size={14} strokeWidth={2.2} />,
              },
            ]}
          />
        </div>

        {/* ═══════════════ TAB 1: BILL REMINDERS ═══════════════ */}
        {tab === 'reminders' && (
          <div className="flex flex-col gap-4 animate-rise-in">
            <div className="flex items-center justify-between gap-2">
              <div className="glass-panel inline-flex items-center gap-1 rounded-2xl p-1">
                <button
                  type="button"
                  onClick={() => setBillView('all')}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                    billView === 'all'
                      ? 'bg-saffron text-white shadow-sm'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Bell size={13} strokeWidth={2.2} />
                  All Bills
                </button>
                <button
                  type="button"
                  onClick={() => setBillView('subscriptions')}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                    billView === 'subscriptions'
                      ? 'bg-saffron text-white shadow-sm'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Repeat size={13} strokeWidth={2.2} />
                  Subscriptions
                </button>
              </div>
            </div>

            {billView === 'subscriptions' ? (
              <SubscriptionsPanel />
            ) : (
              <>
            {/* Summary glass strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-[11px] font-semibold text-text-secondary">
                  Monthly Total
                </p>
                <p className="privacy-amt mt-1 text-lg font-extrabold tabular-nums text-text-primary">
                  {formatRupees(reminderSummary.totalMonthly)}
                </p>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-[11px] font-semibold text-text-secondary">
                  Unpaid Left
                </p>
                <p className="privacy-amt mt-1 text-lg font-extrabold tabular-nums text-saffron-dark dark:text-saffron-light">
                  {formatRupees(reminderSummary.unpaidAmount)}
                </p>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-[11px] font-semibold text-text-secondary">
                  Due Soon
                </p>
                <p
                  className={`mt-1 text-lg font-extrabold tabular-nums ${
                    reminderSummary.dueSoonCount > 0
                      ? 'text-danger'
                      : 'text-deep-green'
                  }`}
                >
                  {reminderSummary.dueSoonCount}
                </p>
              </div>
            </div>

            {/* Add Reminder Glass Drawer */}
            {showAddReminder && (
              <form
                onSubmit={handleCreateReminder}
                className="animate-modal-in glass-panel flex flex-col gap-4 rounded-[24px] p-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-text-primary">
                    {editingReminderId
                      ? 'Edit Reminder'
                      : 'Add Bill or Payment Reminder'}
                  </h2>
                </div>

                {/* Quick presets */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {REMINDER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => {
                        setRTitle(tpl.title);
                        setRAmount(tpl.amount);
                        setRDueDay(tpl.dueDay);
                        setRCategory(tpl.categoryName);
                      }}
                      className="glass-panel-subtle shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold text-text-primary transition-all hover:bg-surface-variant whitespace-nowrap"
                    >
                      {tpl.title}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Title
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={rTitle}
                      onChange={(e) => setRTitle(e.target.value)}
                      placeholder="e.g. House Rent, Netflix"
                      className="glass-input h-11 rounded-xl px-3.5 text-sm font-medium text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Amount (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={rAmount}
                      onChange={(e) =>
                        setRAmount(
                          sanitizeNumericInput(e.target.value, {
                            allowDecimal: true,
                            maxDigits: 8,
                          })
                        )
                      }
                      placeholder="1500"
                      className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Due Day
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={rDueDay}
                      onChange={(e) =>
                        setRDueDay(
                          sanitizeNumericInput(e.target.value, {
                            maxDigits: 2,
                          })
                        )
                      }
                      placeholder="1–31"
                      className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Repeat
                    </span>
                    <select
                      value={rFreq}
                      onChange={(e) =>
                        setRFreq(e.target.value as ReminderFrequency)
                      }
                      className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
                    >
                      <option value="MONTHLY">Monthly</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="ONCE">One-time</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Category
                    </span>
                    <select
                      value={rCategory}
                      onChange={(e) => setRCategory(e.target.value)}
                      className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">
                    Note (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={rNote}
                    onChange={(e) => setRNote(e.target.value)}
                    placeholder="UPI autopay, account ending 4021..."
                    className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-saffron text-sm font-bold text-white shadow-[0_6px_18px_rgba(255,107,0,0.28)] transition-all hover:bg-saffron-dark active:scale-[0.98] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>
                      {editingReminderId ? 'Update Reminder' : 'Save Reminder'}
                    </span>
                  )}
                </button>
              </form>
            )}

            {/* Reminders list */}
            {reminders.length === 0 ? (
              <div className="glass-panel flex flex-col items-center rounded-[24px] px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-family-blue/12 text-family-blue">
                  <CalendarClock size={24} strokeWidth={2} />
                </span>
                <p className="mt-3 text-base font-bold text-text-primary">
                  Never miss a bill or EMI
                </p>
                <p className="mt-1 max-w-sm text-sm text-text-secondary">
                  Add rent, utilities, subscriptions, or SIPs to track due dates and log paid bills in one tap.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddReminder(true)}
                  className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141527] px-4 text-xs font-bold text-white hover:bg-saffron dark:bg-saffron dark:hover:bg-saffron-light"
                >
                  <Plus size={14} />
                  <span>Add first reminder</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {reminders.map((r) => {
                  const st = getReminderStatus(r);
                  const isBusy = busyId === r.id;
                  const statusColor =
                    st.state === 'paid'
                      ? 'text-deep-green'
                      : st.state === 'overdue' || st.state === 'today'
                      ? 'text-danger'
                      : st.state === 'soon'
                      ? 'text-saffron-dark'
                      : 'text-text-secondary';
                  const StatusIcon =
                    st.state === 'paid'
                      ? CheckCircle2
                      : st.state === 'overdue' || st.state === 'today'
                      ? AlertCircle
                      : Clock;

                  return (
                    <div
                      key={r.id}
                      className={`glass-panel card-lift flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${
                        st.isPaid ? 'opacity-78' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <CategoryIconBox
                          iconKey={r.categoryEmoji}
                          name={r.categoryName}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-bold ${
                              st.isPaid
                                ? 'text-text-secondary line-through'
                                : 'text-text-primary'
                            }`}
                          >
                            {r.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${statusColor}`}
                            >
                              <StatusIcon size={12} strokeWidth={2.4} />
                              <span>{st.label}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {r.frequency === 'MONTHLY'
                                ? 'Monthly'
                                : r.frequency === 'WEEKLY'
                                ? 'Weekly'
                                : 'One-time'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{r.categoryName}</span>
                          </div>
                          {r.note && (
                            <p className="mt-0.5 truncate text-xs text-text-secondary/80">
                              {r.note}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-1.5 sm:justify-end">
                        <span className="privacy-amt mr-1 text-base font-extrabold tabular-nums text-text-primary">
                          {formatRupees(r.amount)}
                        </span>
                        {confirmDeleteId === r.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 rounded-xl bg-surface-variant px-2.5 text-xs font-semibold text-text-secondary"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                void runAction(r.id, () => deleteReminder(r.id));
                                setConfirmDeleteId(null);
                              }}
                              className="h-8 rounded-xl bg-danger px-2.5 text-xs font-bold text-white"
                            >
                              Delete
                            </button>
                          </>
                        ) : (
                          <>
                            {st.isPaid ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void runAction(r.id, () =>
                                    toggleReminderPaid(r, false)
                                  )
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-xl border border-divider bg-surface-variant/80 px-3 text-xs font-semibold text-text-secondary hover:bg-surface-variant hover:text-text-primary"
                              >
                                <span>Undo</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void runAction(r.id, () =>
                                    toggleReminderPaid(r, true)
                                  )
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-xl bg-deep-green px-3 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#15703e]"
                              >
                                {isBusy ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <>
                                    <Check size={13} />
                                    <span>Pay &amp; Log</span>
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditReminder(r)}
                              aria-label={`Edit ${r.title}`}
                              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/70 transition-colors hover:bg-saffron-container hover:text-saffron-dark"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(r.id)}
                              aria-label={`Delete ${r.title}`}
                              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/70 transition-colors hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
              </>
            )}
          </div>
        )}

        {/* ═══════════════ TAB 2: SAVINGS VAULTS & GOAL BUCKETS ═══════════════ */}
        {tab === 'vaults' && (
          <VaultsPanel
            showForm={showAddVault}
            onCloseForm={() => setShowAddVault(false)}
            onOpenForm={() => setShowAddVault(true)}
          />
        )}

        {/* ═══════════════ TAB 3: FUTURE BUY PLANS ═══════════════ */}
        {tab === 'plans' && (
          <div className="flex flex-col gap-4 animate-rise-in">
            {/* Summary glass panel */}
            <div className="glass-dark relative overflow-hidden rounded-[24px] p-5 text-white">
              <div className="bg-card-grid pointer-events-none absolute inset-0 opacity-60" />
              <div className="relative z-10 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-white/65">
                      Active Buy Plans Progress
                    </p>
                    <p className="privacy-amt mt-1 text-2xl font-extrabold tabular-nums">
                      {formatRupees(planSummary.totalSaved)}{' '}
                      <span className="text-sm font-medium text-white/60">
                        / {formatRupees(planSummary.totalTarget)}
                      </span>
                    </p>
                  </div>
                  <span className="rounded-xl bg-white/12 px-3 py-1.5 text-xs font-bold tabular-nums text-white ring-1 ring-white/15">
                    {Math.round(planSummary.overallPct)}% funded
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-saffron to-saffron-light transition-all duration-500 ease-out"
                    style={{ width: `${planSummary.overallPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75 tabular-nums">
                  <span>
                    Monthly save plan:{' '}
                    <strong className="text-white">
                      {formatRupees(planSummary.totalMonthlyCommit)}/mo
                    </strong>
                  </span>
                  {fitsBudget !== null && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        fitsBudget ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'
                      }`}
                    >
                      <Wallet size={13} />
                      <span>
                        {fitsBudget
                          ? 'Fits your remaining budget'
                          : 'Exceeds remaining budget'}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Add Plan Glass Form */}
            {showAddPlan && (
              <form
                onSubmit={handleCreatePlan}
                className="animate-modal-in glass-panel flex flex-col gap-4 rounded-[24px] p-5"
              >
                <h2 className="text-base font-bold text-text-primary">
                  {editingPlanId ? 'Edit Future Buy Plan' : 'Plan a Future Purchase'}
                </h2>

                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {PLAN_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => {
                        setPTitle(tpl.title);
                        setPTarget(tpl.target);
                        setPMonthly(tpl.monthly);
                        setPCategory(tpl.categoryName);
                      }}
                      className="glass-panel-subtle shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold text-text-primary transition-all hover:bg-surface-variant whitespace-nowrap"
                    >
                      {tpl.title}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      What do you plan to buy?
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={pTitle}
                      onChange={(e) => setPTitle(e.target.value)}
                      placeholder="e.g. MacBook Air, Goa Trip"
                      className="glass-input h-11 rounded-xl px-3.5 text-sm font-medium text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Target Price (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={pTarget}
                      onChange={(e) =>
                        setPTarget(
                          sanitizeNumericInput(e.target.value, {
                            allowDecimal: true,
                            maxDigits: 9,
                          })
                        )
                      }
                      placeholder="50000"
                      className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Already Saved (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      value={pSaved}
                      onChange={(e) =>
                        setPSaved(
                          sanitizeNumericInput(e.target.value, {
                            allowDecimal: true,
                            maxDigits: 9,
                          })
                        )
                      }
                      className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Monthly Save (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={pMonthly}
                      onChange={(e) =>
                        setPMonthly(
                          sanitizeNumericInput(e.target.value, {
                            allowDecimal: true,
                            maxDigits: 8,
                          })
                        )
                      }
                      placeholder="5000"
                      className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Priority
                    </span>
                    <select
                      value={pPriority}
                      onChange={(e) =>
                        setPPriority(e.target.value as PlanPriority)
                      }
                      className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
                    >
                      <option value="HIGH">High</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="LOW">Low</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Target Month
                    </span>
                    <input
                      type="month"
                      min="2000-01"
                      max="2099-12"
                      value={pDate}
                      onChange={(e) => setPDate(e.target.value)}
                      className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Category
                    </span>
                    <select
                      value={pCategory}
                      onChange={(e) => setPCategory(e.target.value)}
                      className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-text-secondary">
                      Note (optional)
                    </span>
                    <input
                      type="text"
                      maxLength={100}
                      value={pNote}
                      onChange={(e) => setPNote(e.target.value)}
                      placeholder="Wait for festive sale..."
                      className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-saffron text-sm font-bold text-white shadow-[0_6px_18px_rgba(255,107,0,0.28)] transition-all hover:bg-saffron-dark active:scale-[0.98] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>
                      {editingPlanId ? 'Update Plan' : 'Create Future Buy Plan'}
                    </span>
                  )}
                </button>
              </form>
            )}

            {/* Filter tabs */}
            {plans.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    ['active', 'Active'],
                    ['high', 'High Priority'],
                    ['purchased', 'Purchased'],
                    ['all', 'All'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlanFilter(key)}
                    className={`h-8 shrink-0 rounded-xl px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                      planFilter === key
                        ? 'bg-[#141527] text-white dark:bg-saffron'
                        : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Plan cards */}
            {filteredPlans.length === 0 ? (
              <div className="glass-panel flex flex-col items-center rounded-[24px] px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-container text-saffron">
                  <ShoppingBag size={24} strokeWidth={2} />
                </span>
                <p className="mt-3 text-base font-bold text-text-primary">
                  {plans.length === 0
                    ? 'Plan big purchases ahead of time'
                    : 'No plans in this filter'}
                </p>
                <p className="mt-1 max-w-sm text-sm text-text-secondary">
                  Save toward gadgets, travel, home upgrades, or gifts with live progress and budget affordability checks.
                </p>
                {plans.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAddPlan(true)}
                    className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141527] px-4 text-xs font-bold text-white hover:bg-saffron dark:bg-saffron dark:hover:bg-saffron-light"
                  >
                    <Plus size={14} />
                    <span>Add first plan</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {filteredPlans.map((plan) => {
                  const pct =
                    plan.targetAmount > 0
                      ? Math.min((plan.savedAmount / plan.targetAmount) * 100, 100)
                      : 0;
                  const isReady = plan.savedAmount >= plan.targetAmount;
                  const isBusy = busyId === plan.id;
                  const prioText =
                    plan.priority === 'HIGH'
                      ? 'text-danger'
                      : plan.priority === 'LOW'
                      ? 'text-text-secondary'
                      : 'text-family-blue';

                  return (
                    <div
                      key={plan.id}
                      className={`glass-panel card-lift flex flex-col gap-3 rounded-[22px] p-4 ${
                        plan.purchased ? 'opacity-72' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <CategoryIconBox
                            iconKey={plan.categoryEmoji}
                            name={plan.categoryName}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-text-primary">
                              {plan.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-text-secondary">
                              <span className={`font-semibold ${prioText}`}>
                                {plan.priority === 'HIGH'
                                  ? 'High'
                                  : plan.priority === 'LOW'
                                  ? 'Low'
                                  : 'Medium'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {plan.purchased ? 'Purchased' : getEtaText(plan)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {confirmDeleteId === plan.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg bg-surface-variant px-2 py-1 text-[11px] font-semibold text-text-secondary"
                              >
                                No
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  void runAction(plan.id, () => deletePlan(plan.id));
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-danger px-2 py-1 text-[11px] font-bold text-white"
                              >
                                Del
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditPlan(plan)}
                                aria-label={`Edit ${plan.title}`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-text-secondary/65 hover:bg-saffron-container hover:text-saffron-dark"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(plan.id)}
                                aria-label={`Delete ${plan.title}`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-text-secondary/65 hover:bg-danger-bg hover:text-danger"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between text-xs tabular-nums">
                          <span className="privacy-amt font-bold text-text-primary">
                            {formatRupees(plan.savedAmount)} saved
                          </span>
                          <span className="privacy-amt font-semibold text-text-secondary">
                            {Math.round(pct)}% of {formatRupees(plan.targetAmount)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-divider">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ease-out ${
                              plan.purchased || isReady
                                ? 'bg-deep-green'
                                : 'bg-gradient-to-r from-family-blue to-personal-purple'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {plan.note && (
                        <p className="text-xs text-text-secondary">{plan.note}</p>
                      )}

                      {!plan.purchased && (
                        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                          {!isReady &&
                            [500, 1000, 5000].map((amt) => (
                              <button
                                key={amt}
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void runAction(plan.id, () =>
                                    contributePlan(plan, amt)
                                  )
                                }
                                className="glass-panel-subtle h-8 rounded-lg px-2.5 text-[11px] font-bold tabular-nums text-text-primary transition-all hover:bg-surface-variant"
                              >
                                +{amt >= 1000 ? `${amt / 1000}k` : amt}
                              </button>
                            ))}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runAction(plan.id, () =>
                                purchasePlan(plan, true)
                              )
                            }
                            className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg bg-[#141527] px-3 text-[11px] font-bold text-white transition-colors hover:bg-deep-green dark:bg-saffron dark:hover:bg-deep-green"
                          >
                            {isBusy ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <>
                                <Check size={12} />
                                <span>{isReady ? 'Buy & Log' : 'Mark Bought'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══════════════ TAB 4: TRIPS & EVENTS ═══════════════ */}
        {tab === 'trips' && (
          <TripsPanel showForm={showAddTrip} onSetShowForm={setShowAddTrip} />
        )}

        {/* ═══════════════ TAB 5: RECEIPT & WARRANTY VAULT ═══════════════ */}
        {tab === 'receipts' && (
          <ReceiptVaultPanel
            showForm={showAddReceipt}
            onSetShowForm={setShowAddReceipt}
          />
        )}
      </main>
    </div>
  );
};
