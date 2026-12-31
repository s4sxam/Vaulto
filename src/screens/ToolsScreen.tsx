import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Calculator,
  CalendarRange,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileSpreadsheet,
  Flame,
  Gauge,
  Home,
  Landmark,
  Loader2,
  MessageCircle,
  Minus,
  Percent,
  PieChart as PieChartIcon,
  PiggyBank,
  Plus,
  Printer,
  RefreshCw,
  Repeat,
  Scale,
  ShieldCheck,
  Split,
  TrendingUp,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AnimatedSegmentedTabs } from '../components/AnimatedSegmentedTabs';
import { LiquidButton } from '../components/LiquidButton';
import { SpaceMonthControls } from '../components/SpaceMonthControls';
import { SplitHistoryCard } from '../components/SplitHistoryCard';
import {
  DebtPayoffTool,
  TaxEstimatorTool,
  UnitPriceInflationTool,
} from '../components/tools/TaxDebtShopTools';
import {
  EmergencyGoalCalculator,
  FdRdCalculator,
  SipCalculator,
} from '../components/tools/WealthTools';
import { NetWorthTrackerTool } from '../components/tools/NetWorthTrackerTool';
import {
  CreditCardEvaluatorTool,
  SubscriptionAuditTool,
} from '../components/tools/PlanningExtraTools';
import {
  CtcSalaryTool,
  FireRunwayTool,
  RentVsBuyTool,
} from '../components/tools/WealthExtraTools';
import { useVaulto } from '../context/VaultoContext';
import { budgetRepository } from '../data/budgetRepository';
import { SpaceType } from '../types/models';
import {
  buildMonthlyReportText,
  downloadExpensesCsv,
  downloadRangeExpensesCsv,
} from '../utils/export';
import { formatCalendarDate } from '../domain/dates';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatMonthYear, formatRupees, sanitizeNumericInput } from '../utils/formatters';

interface ToolsScreenProps {
  onLogSplitShare: (amount: string, note: string) => void;
  onOpenPlanner?: () => void;
}

type ToolGroup = 'daily' | 'wealth';
type ToolTab =
  | 'stress'
  | 'split'
  | 'subs'
  | 'cards'
  | 'emi'
  | 'rule'
  | 'gst'
  | 'sip'
  | 'emergency'
  | 'fdrd'
  | 'tax'
  | 'debt'
  | 'unit'
  | 'networth'
  | 'salary'
  | 'rentbuy'
  | 'fire';

const DAILY_TABS: { id: ToolTab; label: string; Icon: typeof Gauge }[] = [
  { id: 'stress', label: 'Spend Test', Icon: Gauge },
  { id: 'split', label: 'Bill Split', Icon: Split },
  { id: 'subs', label: 'Subs Audit', Icon: Repeat },
  { id: 'cards', label: 'Card Check', Icon: CreditCard },
  { id: 'emi', label: 'EMI Loan', Icon: Landmark },
  { id: 'rule', label: '50/30/20', Icon: PieChartIcon },
  { id: 'gst', label: 'GST & Export', Icon: Percent },
];

const WEALTH_TABS: { id: ToolTab; label: string; Icon: typeof Gauge }[] = [
  { id: 'networth', label: 'Net Worth', Icon: Landmark },
  { id: 'salary', label: 'Salary CTC', Icon: Briefcase },
  { id: 'rentbuy', label: 'Rent vs Buy', Icon: Home },
  { id: 'fire', label: 'FIRE Runway', Icon: Flame },
  { id: 'sip', label: 'SIP Growth', Icon: TrendingUp },
  { id: 'emergency', label: 'Safety & Goal', Icon: ShieldCheck },
  { id: 'fdrd', label: 'FD / RD', Icon: PiggyBank },
  { id: 'tax', label: 'Tax Regime', Icon: Calculator },
  { id: 'debt', label: 'Debt Payoff', Icon: CreditCard },
  { id: 'unit', label: 'Unit & Infl.', Icon: Scale },
];

export const ToolsScreen: React.FC<ToolsScreenProps> = ({
  onLogSplitShare,
  onOpenPlanner,
}) => {
  const {
    expenses,
    reminders,
    activeSpace,
    family,
    profile,
    month,
    year,
    currentBudget,
    totalSpent,
    totalIncome,
    firebaseUser,
    setPersonalBudget,
    updateFamilyBudget,
    showToast,
  } = useVaulto();

  const [toolGroup, setToolGroup] = useState<ToolGroup>('daily');
  const [tab, setTab] = useState<ToolTab>('stress');

  // ── 1. Monthly Spend Stress-Test state ────────────────────────────────────
  const [simIncomeInput, setSimIncomeInput] = useState('60000');
  const simIncome = Math.min(Math.max(Number(simIncomeInput) || 0, 0), 10_000_000);
  const [simFixed, setSimFixed] = useState(18000);
  const [simFood, setSimFood] = useState(9000);
  const [simTransport, setSimTransport] = useState(4000);
  const [simLifestyle, setSimLifestyle] = useState(8000);
  const [simMisc, setSimMisc] = useState(3000);
  const [applyingBudget, setApplyingBudget] = useState(false);

  // ── 2. Bill Splitter state ────────────────────────────────────────────────
  const [billAmount, setBillAmount] = useState('1200');
  const [people, setPeople] = useState(2);
  const [gstPct, setGstPct] = useState(0);
  const [tipPct, setTipPct] = useState(0);
  const [splitCopied, setSplitCopied] = useState(false);

  // ── 3. EMI & Loan Calculator state ────────────────────────────────────────
  const [loanAmount, setLoanAmount] = useState('500000');
  const [interestRate, setInterestRate] = useState('9.5');
  const [tenureVal, setTenureVal] = useState('3');
  const [tenureUnit, setTenureUnit] = useState<'years' | 'months'>('years');

  // ── 4. 50/30/20 Rule state ────────────────────────────────────────────────
  const [takeHome, setTakeHome] = useState('50000');

  // ── 5. Discount + GST & Export state ──────────────────────────────────────
  const [origPrice, setOrigPrice] = useState('2499');
  const [discPct, setDiscPct] = useState('20');
  const [itemGstPct, setItemGstPct] = useState('18');
  const [reportCopied, setReportCopied] = useState(false);
  const [rangeFrom, setRangeFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 2, 1);
    return formatCalendarDate(d);
  });
  const [rangeTo, setRangeTo] = useState(() => formatCalendarDate(new Date()));
  const [exportingRange, setExportingRange] = useState(false);

  const visibleTabs = toolGroup === 'daily' ? DAILY_TABS : WEALTH_TABS;

  const handleGroupChange = (group: ToolGroup) => {
    setToolGroup(group);
    setTab(group === 'daily' ? 'stress' : 'networth');
  };

  const handleExportRange = async () => {
    const ownerOrFamilyId =
      activeSpace === SpaceType.FAMILY ? family?.id : firebaseUser?.uid;
    if (!ownerOrFamilyId || !rangeFrom || !rangeTo) return;
    const fromMs = new Date(`${rangeFrom}T00:00:00`).getTime();
    const toMs = new Date(`${rangeTo}T23:59:59.999`).getTime();
    if (Number.isNaN(fromMs) || Number.isNaN(toMs) || fromMs > toMs) {
      showToast('Pick a valid start and end date', 'warning');
      return;
    }
    setExportingRange(true);
    try {
      const ranged = await budgetRepository.fetchExpensesForRange(
        activeSpace,
        ownerOrFamilyId,
        fromMs,
        toMs
      );
      if (ranged.length === 0) {
        showToast('No expenses found in that date range', 'info');
        return;
      }
      downloadRangeExpensesCsv({
        expenses: ranged,
        spaceType: activeSpace,
        spaceLabel,
        fromDate: rangeFrom,
        toDate: rangeTo,
      });
      showToast(`Exported ${ranged.length} records`);
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not export expenses.'), 'warning');
    } finally {
      setExportingRange(false);
    }
  };

  // Prefill calculators from logged monthly income once when available
  const seededIncomeRef = useRef(false);
  useEffect(() => {
    if (!seededIncomeRef.current && totalIncome > 0) {
      const rounded = Math.round(totalIncome);
      setSimIncomeInput(String(rounded));
      setTakeHome(String(rounded));
      seededIncomeRef.current = true;
    }
  }, [totalIncome]);

  const isFamilyBudgetTarget = activeSpace === SpaceType.FAMILY && Boolean(family);
  const spaceLabel =
    activeSpace === SpaceType.FAMILY
      ? family?.name || 'Family'
      : profile?.name || 'Personal';
  const monthLabel = formatMonthYear(month, year);

  // ── Computations ──────────────────────────────────────────────────────────
  const stress = useMemo(() => {
    const totalOut = simFixed + simFood + simTransport + simLifestyle + simMisc;
    const surplus = simIncome - totalOut;
    const savingsRate = simIncome > 0 ? (surplus / simIncome) * 100 : 0;
    const safeWeekly = surplus > 0 ? surplus / 4 : 0;
    const yearlySavings = surplus * 12;

    const chartData = [
      { name: 'Fixed & Bills', value: simFixed, color: '#3A86FF' },
      { name: 'Food', value: simFood, color: '#FF6B00' },
      { name: 'Transport', value: simTransport, color: '#8B2FC9' },
      { name: 'Shopping', value: simLifestyle, color: '#E11D48' },
      { name: 'Misc', value: simMisc, color: '#64748B' },
      ...(surplus > 0
        ? [{ name: 'Savings', value: surplus, color: '#1B8A4E' }]
        : []),
    ].filter((d) => d.value > 0);

    let verdict: {
      label: string;
      text: string;
      color: string;
      bg: string;
      Icon: typeof CheckCircle2;
    };
    if (surplus < 0) {
      verdict = {
        label: 'Deficit Warning',
        text: `Overspending income by ${formatRupees(-surplus)}/mo`,
        color: 'text-danger',
        bg: 'bg-danger-bg/90',
        Icon: AlertCircle,
      };
    } else if (savingsRate < 15) {
      verdict = {
        label: 'Tight Margin',
        text: `Only ${Math.round(savingsRate)}% left — aim for 20%+ savings`,
        color: 'text-saffron-dark',
        bg: 'bg-saffron-container/90',
        Icon: AlertCircle,
      };
    } else {
      verdict = {
        label: 'Healthy Surplus',
        text: `Saving ${Math.round(savingsRate)}% of monthly income`,
        color: 'text-deep-green',
        bg: 'bg-deep-green-container/85',
        Icon: CheckCircle2,
      };
    }
    return { totalOut, surplus, savingsRate, safeWeekly, yearlySavings, chartData, verdict };
  }, [simIncome, simFixed, simFood, simTransport, simLifestyle, simMisc]);

  const reminderTotal = useMemo(
    () => reminders.reduce((s, r) => s + r.amount, 0),
    [reminders]
  );

  const splitResult = useMemo(() => {
    const base = Math.max(Number(billAmount) || 0, 0);
    const gstAmt = base * (gstPct / 100);
    const tipAmt = base * (tipPct / 100);
    const total = base + gstAmt + tipAmt;
    const perPerson = people > 0 ? total / people : total;
    return { base, gstAmt, tipAmt, total, perPerson };
  }, [billAmount, gstPct, tipPct, people]);

  const emiResult = useMemo(() => {
    const principal = Math.max(Number(loanAmount) || 0, 0);
    const annualRate = Math.max(Number(interestRate) || 0, 0);
    const rawTenure = Math.max(Number(tenureVal) || 0, 0);
    const n = tenureUnit === 'years' ? Math.round(rawTenure * 12) : Math.round(rawTenure);
    if (principal <= 0 || n <= 0) {
      return { emi: 0, totalPayable: 0, totalInterest: 0, months: 0, chart: [] };
    }
    const r = annualRate / 12 / 100;
    const emi =
      r === 0
        ? principal / n
        : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayable = emi * n;
    const totalInterest = Math.max(totalPayable - principal, 0);
    const chart = [
      { name: 'Principal', value: Math.round(principal), color: '#3A86FF' },
      { name: 'Interest', value: Math.round(totalInterest), color: '#FF6B00' },
    ];
    return { emi, totalPayable, totalInterest, months: n, chart };
  }, [loanAmount, interestRate, tenureVal, tenureUnit]);

  const rule503020 = useMemo(() => {
    const inc = Math.max(Number(takeHome) || 0, 0);
    return {
      income: inc,
      needs: inc * 0.5,
      wants: inc * 0.3,
      savings: inc * 0.2,
    };
  }, [takeHome]);

  const gstCalc = useMemo(() => {
    const price = Math.max(Number(origPrice) || 0, 0);
    const d = Math.min(Math.max(Number(discPct) || 0, 0), 100);
    const g = Math.min(Math.max(Number(itemGstPct) || 0, 0), 100);
    const discountAmt = price * (d / 100);
    const afterDiscount = price - discountAmt;
    const taxAmt = afterDiscount * (g / 100);
    const finalPrice = afterDiscount + taxAmt;
    return { price, discountAmt, afterDiscount, taxAmt, finalPrice };
  }, [origPrice, discPct, itemGstPct]);

  const copyText = async (text: string, onDone: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onDone(true);
      showToast('Copied to clipboard');
      window.setTimeout(() => onDone(false), 2000);
    } catch {
      onDone(false);
    }
  };

  const applyTargetBudget = async (rawAmount: number, toastPrefix?: string) => {
    const limit = Math.min(Math.round(rawAmount), 10_000_000);
    if (limit <= 0) return;
    try {
      if (isFamilyBudgetTarget) {
        await updateFamilyBudget(limit);
        showToast(
          toastPrefix
            ? `${toastPrefix} — Family budget set to ${formatRupees(limit)}`
            : `Family budget set to ${formatRupees(limit)}`
        );
      } else {
        await setPersonalBudget(limit);
        showToast(
          toastPrefix
            ? `${toastPrefix} — Personal budget set to ${formatRupees(limit)}`
            : `Personal budget set to ${formatRupees(limit)}`
        );
      }
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not update budget.'), 'warning');
    }
  };

  const handleApplySimBudget = async () => {
    if (stress.totalOut <= 0) return;
    setApplyingBudget(true);
    try {
      await applyTargetBudget(stress.totalOut);
    } finally {
      setApplyingBudget(false);
    }
  };

  const sliderRow = (
    label: string,
    value: number,
    max: number,
    step: number,
    color: string,
    setter: (v: number) => void
  ) => (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-semibold text-text-primary">
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          <span>{label}</span>
        </span>
        <span className="font-bold tabular-nums text-text-primary">
          {formatRupees(value)}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(e) => setter(Number(e.target.value))}
        className="vaulto-slider w-full"
      />
    </div>
  );

  return (
    <div className="animate-page-in min-h-screen pb-28">
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-text-primary leading-tight">
              Finance Tools
            </h1>
            <p className="text-xs font-medium text-text-secondary">
              {spaceLabel} · {monthLabel}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 pt-5 sm:px-6">
        <div className="no-print flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SpaceMonthControls />
            <AnimatedSegmentedTabs
              ariaLabel="Tool category"
              size="sm"
              variant="subtle"
              activeId={toolGroup}
              onChange={handleGroupChange}
              items={[
                { id: 'daily', label: 'Daily Tools' },
                { id: 'wealth', label: 'Wealth & Tax' },
              ]}
              className="min-w-[200px]"
            />
          </div>

          {/* Scrollable glass tab bar */}
          <div className="glass-panel no-scrollbar flex items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
            {visibleTabs.map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex h-9 shrink-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-all duration-200 ${
                    active
                      ? 'bg-[#141527] text-white shadow-[0_5px_14px_rgba(20,21,39,0.2)] dark:bg-saffron'
                      : 'text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                  }`}
                >
                  <Icon size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ═══════════════ 1. MONTHLY SPEND STRESS-TEST ═══════════════ */}
        {tab === 'stress' && (
          <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
            <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-text-primary">
                    Monthly Spend Test
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Adjust sliders to test how much you spend and save every month
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {totalIncome > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimIncomeInput(String(Math.round(totalIncome)));
                        showToast('Synced income from Cashflow', 'info');
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-deep-green/25 bg-deep-green/10 px-3 text-xs font-bold text-deep-green hover:bg-deep-green/18"
                    >
                      <RefreshCw size={12} />
                      <span>Use Income</span>
                    </button>
                  )}
                  {reminderTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimFixed(Math.round(reminderTotal));
                        showToast('Synced bills from Reminders', 'info');
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-family-blue/25 bg-family-blue/10 px-3 text-xs font-bold text-family-blue hover:bg-family-blue/18"
                    >
                      <RefreshCw size={12} />
                      <span>Sync Bills ({formatRupees(reminderTotal)})</span>
                    </button>
                  )}
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Monthly Income (₹)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={simIncomeInput}
                  onChange={(e) =>
                    setSimIncomeInput(
                      sanitizeNumericInput(e.target.value, { maxDigits: 8 })
                    )
                  }
                  className="glass-input h-11 rounded-xl px-3.5 text-base font-extrabold tabular-nums text-text-primary outline-none focus:border-saffron"
                />
              </label>

              <div className="flex flex-col gap-3.5 pt-1">
                {sliderRow('Fixed Bills, Rent & EMIs', simFixed, Math.max(simIncome, 50000), 500, '#3A86FF', setSimFixed)}
                {sliderRow('Food & Groceries', simFood, Math.max(Math.round(simIncome * 0.6), 25000), 500, '#FF6B00', setSimFood)}
                {sliderRow('Transport & Fuel', simTransport, Math.max(Math.round(simIncome * 0.4), 15000), 250, '#8B2FC9', setSimTransport)}
                {sliderRow('Shopping & Dining', simLifestyle, Math.max(Math.round(simIncome * 0.5), 25000), 500, '#E11D48', setSimLifestyle)}
                {sliderRow('Entertainment & Misc', simMisc, Math.max(Math.round(simIncome * 0.4), 15000), 250, '#64748B', setSimMisc)}
              </div>
            </section>

            <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-5">
              <div
                className={`flex items-start gap-2.5 rounded-2xl p-3.5 ${stress.verdict.bg} ${stress.verdict.color}`}
              >
                <stress.verdict.Icon size={18} className="mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-extrabold">{stress.verdict.label}</p>
                  <p className="text-xs font-medium opacity-90">
                    {stress.verdict.text}
                  </p>
                </div>
              </div>

              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stress.chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {stress.chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatRupees(Number(val ?? 0))}
                      contentStyle={{
                        backgroundColor: 'rgba(20, 21, 39, 0.92)',
                        border: 'none',
                        borderRadius: 12,
                        color: '#fff',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="glass-panel-subtle rounded-xl p-3">
                  <p className="text-text-secondary">Monthly Spend</p>
                  <p className="mt-0.5 text-base font-extrabold tabular-nums text-text-primary">
                    {formatRupees(stress.totalOut)}
                  </p>
                </div>
                <div className="glass-panel-subtle rounded-xl p-3">
                  <p className="text-text-secondary">Monthly Left</p>
                  <p
                    className={`mt-0.5 text-base font-extrabold tabular-nums ${
                      stress.surplus >= 0 ? 'text-deep-green' : 'text-danger'
                    }`}
                  >
                    {stress.surplus < 0
                      ? `-${formatRupees(-stress.surplus)}`
                      : formatRupees(stress.surplus)}
                  </p>
                </div>
                <div className="glass-panel-subtle rounded-xl p-3">
                  <p className="text-text-secondary">Safe Weekly Extra</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-text-primary">
                    {formatRupees(stress.safeWeekly)}
                  </p>
                </div>
                <div className="glass-panel-subtle rounded-xl p-3">
                  <p className="text-text-secondary">Yearly Savings</p>
                  <p
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      stress.yearlySavings >= 0 ? 'text-deep-green' : 'text-danger'
                    }`}
                  >
                    {stress.yearlySavings < 0
                      ? `-${formatRupees(-stress.yearlySavings)}`
                      : formatRupees(stress.yearlySavings)}
                  </p>
                </div>
              </div>

              <LiquidButton
                variant="primary"
                disabled={applyingBudget || stress.totalOut <= 0}
                onClick={handleApplySimBudget}
                className="mt-auto h-11 rounded-xl px-4 text-xs"
              >
                {applyingBudget ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <>
                    <Check size={14} className="transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110" />
                    <span>
                      Apply {formatRupees(stress.totalOut)} as{' '}
                      {isFamilyBudgetTarget ? 'Family' : 'Personal'} Budget
                    </span>
                  </>
                )}
              </LiquidButton>
            </section>
          </div>
        )}

        {/* ═══════════════ 2. BILL SPLITTER ═══════════════ */}
        {tab === 'split' && (
          <div className="animate-rise-in mx-auto flex w-full max-w-xl flex-col gap-5">
            <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
            <div>
              <h2 className="text-base font-bold text-text-primary">Bill Splitter</h2>
              <p className="text-xs text-text-secondary">
                Split group bills evenly with optional GST &amp; tip
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Bill Subtotal (₹)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={billAmount}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '' || /^\d{0,7}(\.\d{0,2})?$/.test(v)) {
                      setBillAmount(v);
                    }
                  }}
                  className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-family-blue"
                />
              </label>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Split Between
                </span>
                <div className="glass-panel-subtle flex h-11 items-center justify-between rounded-xl px-1.5">
                  <button
                    type="button"
                    onClick={() => setPeople((p) => Math.max(2, p - 1))}
                    aria-label="Decrease people"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-variant hover:text-text-primary"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="text-sm font-bold tabular-nums text-text-primary">
                    {people}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPeople((p) => Math.min(20, p + 1))}
                    aria-label="Increase people"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-variant hover:text-text-primary"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-secondary">GST / Tax</span>
                <div className="flex gap-1">
                  {[0, 5, 12, 18].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setGstPct(pct)}
                      className={`h-8 flex-1 rounded-lg text-xs font-semibold tabular-nums transition-all ${
                        gstPct === pct
                          ? 'bg-family-blue text-white shadow-sm'
                          : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-secondary">Tip</span>
                <div className="flex gap-1">
                  {[0, 5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setTipPct(pct)}
                      className={`h-8 flex-1 rounded-lg text-xs font-semibold tabular-nums transition-all ${
                        tipPct === pct
                          ? 'bg-saffron text-white shadow-sm'
                          : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="glass-dark flex items-center justify-between rounded-2xl p-4 text-white">
              <div>
                <p className="text-xs text-white/65">Each person pays</p>
                <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
                  {formatRupees(splitResult.perPerson)}
                </p>
              </div>
              <div className="text-right text-xs text-white/70 tabular-nums">
                <p>Total bill</p>
                <p className="mt-0.5 text-sm font-bold text-white">
                  {formatRupees(splitResult.total)}
                </p>
              </div>
            </div>

            {(() => {
              const splitSummary = [
                'Bill Split Summary',
                `Subtotal: ${formatRupees(splitResult.base)}`,
                gstPct > 0 ? `GST (${gstPct}%): ${formatRupees(splitResult.gstAmt)}` : null,
                tipPct > 0 ? `Tip (${tipPct}%): ${formatRupees(splitResult.tipAmt)}` : null,
                `Total: ${formatRupees(splitResult.total)}`,
                `Split (${people} people): ${formatRupees(splitResult.perPerson)} each`,
              ]
                .filter(Boolean)
                .join('\n');
              return (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(splitSummary, setSplitCopied)}
                    className="glass-panel-subtle flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-text-primary hover:bg-surface-variant"
                  >
                    {splitCopied ? <Check size={14} className="text-deep-green" /> : <Copy size={14} />}
                    <span>{splitCopied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(splitSummary)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-deep-green/12 px-3 text-xs font-bold text-deep-green hover:bg-deep-green/20 whitespace-nowrap"
                  >
                    <MessageCircle size={14} />
                    <span>WhatsApp</span>
                  </a>
                  <LiquidButton
                    variant="saffron"
                    disabled={splitResult.perPerson <= 0}
                    onClick={() =>
                      onLogSplitShare(
                        String(Math.round(splitResult.perPerson * 100) / 100),
                        `Split bill (${people} people)`
                      )
                    }
                    className="h-10 flex-1 rounded-xl px-3 text-xs"
                  >
                    <span>Log My Share</span>
                    <ArrowUpRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </LiquidButton>
                </div>
              );
            })()}
            </section>

            <SplitHistoryCard
              currentTotal={splitResult.total}
              currentPeople={people}
              perPerson={splitResult.perPerson}
            />
          </div>
        )}

        {/* ═══════════════ 3. EMI & LOAN CALCULATOR ═══════════════ */}
        {tab === 'emi' && (
          <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
            <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
              <div>
                <h2 className="text-base font-bold text-text-primary">
                  EMI &amp; Loan Calculator
                </h2>
                <p className="text-xs text-text-secondary">
                  Estimate monthly payments for gadgets, bike, car, or home loans
                </p>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Loan Amount (₹)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={loanAmount}
                  onChange={(e) =>
                    setLoanAmount(
                      sanitizeNumericInput(e.target.value, { maxDigits: 9 })
                    )
                  }
                  className="glass-input h-11 rounded-xl px-3.5 text-base font-extrabold tabular-nums text-text-primary outline-none focus:border-family-blue"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">
                    Interest Rate (% p.a.)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={interestRate}
                    onChange={(e) =>
                      setInterestRate(
                        sanitizeNumericInput(e.target.value, {
                          allowDecimal: true,
                          maxDecimals: 2,
                          maxDigits: 2,
                        })
                      )
                    }
                    className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-family-blue"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">
                    Tenure
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="1"
                      value={tenureVal}
                      onChange={(e) =>
                        setTenureVal(
                          sanitizeNumericInput(e.target.value, { maxDigits: 3 })
                        )
                      }
                      className="glass-input h-11 w-full rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-family-blue"
                    />
                    <select
                      value={tenureUnit}
                      onChange={(e) => setTenureUnit(e.target.value as 'years' | 'months')}
                      className="glass-input h-11 shrink-0 rounded-xl px-2 text-xs font-bold text-text-primary outline-none"
                    >
                      <option value="years">Yr</option>
                      <option value="months">Mo</option>
                    </select>
                  </div>
                </label>
              </div>

              <div className="glass-dark flex items-center justify-between rounded-2xl p-4 text-white">
                <div>
                  <p className="text-xs text-white/65">Monthly EMI</p>
                  <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
                    {formatRupees(emiResult.emi)}
                  </p>
                </div>
                <div className="text-right text-xs text-white/70 tabular-nums">
                  <p>{emiResult.months} months</p>
                  <p className="mt-0.5 text-sm font-bold text-white">
                    Total {formatRupees(emiResult.totalPayable)}
                  </p>
                </div>
              </div>
            </section>

            <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-5">
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={emiResult.chart}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {emiResult.chart.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatRupees(Number(val ?? 0))}
                      contentStyle={{
                        backgroundColor: 'rgba(20, 21, 39, 0.92)',
                        border: 'none',
                        borderRadius: 12,
                        color: '#fff',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="glass-panel-subtle rounded-xl p-3">
                  <p className="text-text-secondary">Principal</p>
                  <p className="mt-0.5 text-sm font-extrabold tabular-nums text-family-blue">
                    {formatRupees(Number(loanAmount) || 0)}
                  </p>
                </div>
                <div className="glass-panel-subtle rounded-xl p-3">
                  <p className="text-text-secondary">Total Interest</p>
                  <p className="mt-0.5 text-sm font-extrabold tabular-nums text-saffron-dark">
                    {formatRupees(emiResult.totalInterest)}
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ═══════════════ 4. 50/30/20 BUDGET RULE ═══════════════ */}
        {tab === 'rule' && (
          <section className="animate-rise-in glass-panel mx-auto flex w-full max-w-2xl flex-col gap-5 rounded-[24px] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-text-primary">
                  50 / 30 / 20 Budget Planner
                </h2>
                <p className="text-xs text-text-secondary">
                  Recommended allocation across essentials, lifestyle, and savings
                </p>
              </div>
              {totalIncome > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTakeHome(String(Math.round(totalIncome)));
                    showToast('Synced income from Cashflow', 'info');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-deep-green/25 bg-deep-green/10 px-3 text-xs font-bold text-deep-green hover:bg-deep-green/18"
                >
                  <RefreshCw size={12} />
                  <span>Use Income</span>
                </button>
              )}
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Monthly Take-Home Salary (₹)
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={takeHome}
                onChange={(e) =>
                  setTakeHome(
                    sanitizeNumericInput(e.target.value, { maxDigits: 8 })
                  )
                }
                className="glass-input h-12 rounded-xl px-4 text-lg font-extrabold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="glass-panel-subtle rounded-2xl p-4">
                <p className="text-xs font-semibold text-family-blue">50% Needs</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-text-primary">
                  {formatRupees(rule503020.needs)}
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  Rent, groceries, bills, EMIs
                </p>
              </div>
              <div className="glass-panel-subtle rounded-2xl p-4">
                <p className="text-xs font-semibold text-saffron-dark">30% Wants</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-text-primary">
                  {formatRupees(rule503020.wants)}
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  Dining, travel, shopping
                </p>
              </div>
              <div className="glass-panel-subtle rounded-2xl p-4">
                <p className="text-xs font-semibold text-deep-green">20% Savings</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-text-primary">
                  {formatRupees(rule503020.savings)}
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  SIP, emergency fund, goals
                </p>
              </div>
            </div>

            {rule503020.income > 0 && (
              <div className="glass-dark flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-white">
                <div className="text-xs">
                  <p className="text-white/65">Actual Spend in {monthLabel}</p>
                  <p className="privacy-amt mt-0.5 text-lg font-extrabold tabular-nums">
                    {formatRupees(totalSpent)}{' '}
                    <span className="text-xs font-medium text-white/65">
                      of {formatRupees(rule503020.needs + rule503020.wants)} target spend
                    </span>
                  </p>
                </div>
                <LiquidButton
                  variant="saffron"
                  onClick={() =>
                    void applyTargetBudget(
                      rule503020.needs + rule503020.wants,
                      '80% spend cap applied'
                    )
                  }
                  className="h-9 rounded-xl px-3.5 text-xs"
                >
                  <Check size={14} />
                  <span>
                    Set as {isFamilyBudgetTarget ? 'Family' : 'Personal'} Budget
                  </span>
                </LiquidButton>
              </div>
            )}
          </section>
        )}

        {/* ═══════════════ 5. DISCOUNT + GST & EXPORT ═══════════════ */}
        {tab === 'gst' && (
          <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-2">
            <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
              <div>
                <h2 className="text-base font-bold text-text-primary">
                  Discount &amp; GST Calculator
                </h2>
                <p className="text-xs text-text-secondary">
                  Check the real checkout price before you buy
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">Price (₹)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={origPrice}
                    onChange={(e) =>
                      setOrigPrice(
                        sanitizeNumericInput(e.target.value, {
                          allowDecimal: true,
                          maxDigits: 8,
                        })
                      )
                    }
                    className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">Discount %</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={discPct}
                    onChange={(e) =>
                      setDiscPct(
                        sanitizeNumericInput(e.target.value, {
                          allowDecimal: true,
                          maxDigits: 3,
                        })
                      )
                    }
                    className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">GST %</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={itemGstPct}
                    onChange={(e) =>
                      setItemGstPct(
                        sanitizeNumericInput(e.target.value, {
                          allowDecimal: true,
                          maxDigits: 3,
                        })
                      )
                    }
                    className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
                  />
                </label>
              </div>

              <div className="glass-dark flex flex-col gap-2 rounded-2xl p-4 text-white">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-white/65">Final Price</span>
                  <span className="text-2xl font-extrabold tabular-nums">
                    {formatRupees(gstCalc.finalPrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs text-white/75 tabular-nums">
                  <span>Discount saved: {formatRupees(gstCalc.discountAmt)}</span>
                  <span>GST added: {formatRupees(gstCalc.taxAmt)}</span>
                </div>
              </div>
            </section>

            <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-saffron-container text-saffron-dark">
                  <FileSpreadsheet size={20} strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-text-primary">
                    Export Statement
                  </h2>
                  <p className="text-xs text-text-secondary tabular-nums">
                    {expenses.length} {expenses.length === 1 ? 'record' : 'records'} ·{' '}
                    <span className="privacy-amt">{formatRupees(totalSpent)}</span> in {monthLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={expenses.length === 0}
                  onClick={() => {
                    const text = buildMonthlyReportText({
                      expenses,
                      spaceLabel,
                      month,
                      year,
                      budget: currentBudget,
                      spent: totalSpent,
                    });
                    void copyText(text, setReportCopied);
                  }}
                  className="glass-panel-subtle flex h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold text-text-primary hover:bg-surface-variant disabled:opacity-50"
                >
                  {reportCopied ? (
                    <Check size={14} className="text-deep-green" />
                  ) : (
                    <Copy size={14} />
                  )}
                  <span>{reportCopied ? 'Report Copied' : 'Copy Monthly Report'}</span>
                </button>
                <button
                  type="button"
                  disabled={expenses.length === 0}
                  onClick={() => {
                    downloadExpensesCsv({
                      expenses,
                      spaceType: activeSpace,
                      spaceLabel,
                      month,
                      year,
                    });
                    showToast('CSV statement downloaded');
                  }}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#141527] text-xs font-bold text-white hover:bg-saffron disabled:opacity-50 dark:bg-saffron dark:hover:bg-saffron-light"
                >
                  <Download size={14} />
                  <span>Download CSV Statement</span>
                </button>
                <button
                  type="button"
                  disabled={expenses.length === 0}
                  onClick={() => window.print()}
                  className="glass-panel-subtle flex h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold text-text-primary hover:bg-surface-variant disabled:opacity-50"
                >
                  <Printer size={14} />
                  <span>Print / Save PDF Statement</span>
                </button>
              </div>
            </section>

            {/* Custom Date-Range CSV Export */}
            <section className="no-print glass-panel flex flex-col gap-3 rounded-[24px] p-5 md:col-span-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-family-blue/12 text-family-blue">
                  <CalendarRange size={18} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-text-primary">
                    Custom Date-Range Export
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Download quarterly, yearly, or custom date-range CSV reports for {spaceLabel}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">From</span>
                  <input
                    type="date"
                    value={rangeFrom}
                    onChange={(e) => setRangeFrom(e.target.value)}
                    className="glass-input h-10 rounded-xl px-3 text-xs font-bold text-text-primary outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-text-secondary">To</span>
                  <input
                    type="date"
                    value={rangeTo}
                    onChange={(e) => setRangeTo(e.target.value)}
                    className="glass-input h-10 rounded-xl px-3 text-xs font-bold text-text-primary outline-none"
                  />
                </label>
                <button
                  type="button"
                  disabled={exportingRange}
                  onClick={() => void handleExportRange()}
                  className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-family-blue px-4 text-xs font-bold text-white hover:bg-[#2d74e6] disabled:opacity-50"
                >
                  {exportingRange ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>Export Range CSV</span>
                </button>
              </div>
            </section>

            {/* Print-only statement layout for Save as PDF */}
            <section className="hidden print:block md:col-span-2">
              <div className="border-b border-gray-300 pb-3">
                <h2 className="text-xl font-bold text-black">
                  Vaulto Statement — {spaceLabel}
                </h2>
                <p className="text-xs text-gray-600">
                  {monthLabel} · {expenses.length} transactions · Total Spent:{' '}
                  {formatRupees(totalSpent)} · Budget: {formatRupees(currentBudget)}
                </p>
              </div>
              <table className="mt-4 w-full border-collapse text-left text-xs text-black">
                <thead>
                  <tr className="border-b border-gray-300">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Note</th>
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((exp) => (
                    <tr key={exp.id} className="border-b border-gray-100">
                      <td className="py-1.5 pr-3">
                        {formatCalendarDate(exp.date)}
                      </td>
                      <td className="py-1.5 pr-3">{exp.categoryName}</td>
                      <td className="py-1.5 pr-3">{exp.note || '—'}</td>
                      <td className="py-1.5 pr-3">{exp.paymentMethod || 'UPI'}</td>
                      <td className="py-1.5 text-right tabular-nums">
                        {formatRupees(exp.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {/* ═══════════════ EXTRA DAILY TOOLS ═══════════════ */}
        {tab === 'subs' && <SubscriptionAuditTool onOpenPlanner={onOpenPlanner} />}
        {tab === 'cards' && <CreditCardEvaluatorTool />}

        {/* ═══════════════ WEALTH & TAX CALCULATORS ═══════════════ */}
        {tab === 'networth' && <NetWorthTrackerTool />}
        {tab === 'salary' && (
          <CtcSalaryTool
            onApplyTakeHome={(monthlyInHand) => {
              const rounded = String(Math.round(monthlyInHand));
              setTakeHome(rounded);
              setSimIncomeInput(rounded);
              setToolGroup('daily');
              setTab('rule');
              showToast('Synced in-hand salary to 50/30/20 & Spend Test');
            }}
          />
        )}
        {tab === 'rentbuy' && <RentVsBuyTool />}
        {tab === 'fire' && <FireRunwayTool />}
        {tab === 'sip' && <SipCalculator />}
        {tab === 'emergency' && <EmergencyGoalCalculator />}
        {tab === 'fdrd' && <FdRdCalculator />}
        {tab === 'tax' && <TaxEstimatorTool />}
        {tab === 'debt' && <DebtPayoffTool />}
        {tab === 'unit' && <UnitPriceInflationTool />}
      </main>
    </div>
  );
};
