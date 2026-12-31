import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Home,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedSegmentedTabs } from '../AnimatedSegmentedTabs';
import { useVaulto } from '../../context/VaultoContext';
import {
  calculateCtcBreakdown,
  calculateFirePlan,
  compareRentVsBuy,
} from '../../domain/extraCalculators';
import { formatRupees, sanitizeNumericInput } from '../../utils/formatters';

function formatCompactInr(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(1)}Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(1)}L`;
  if (abs >= 1_000) return `${sign}₹${Math.round(abs / 1_000)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

// ── 1. Rent vs. Buy Calculator ────────────────────────────────────────────────
export const RentVsBuyTool: React.FC = () => {
  const [homePrice, setHomePrice] = useState('6000000');
  const [downPaymentPct, setDownPaymentPct] = useState('20');
  const [loanRate, setLoanRate] = useState('8.75');
  const [tenureYears, setTenureYears] = useState('20');
  const [maintenance, setMaintenance] = useState('4000');
  const [appreciation, setAppreciation] = useState('6');
  const [monthlyRent, setMonthlyRent] = useState('22000');
  const [rentIncrease, setRentIncrease] = useState('6');
  const [sipReturn, setSipReturn] = useState('12');
  const [horizonYears, setHorizonYears] = useState('15');

  const res = useMemo(
    () =>
      compareRentVsBuy({
        homePrice: Number(homePrice) || 0,
        downPaymentPct: Number(downPaymentPct) || 0,
        loanRatePct: Number(loanRate) || 0,
        loanTenureYears: Number(tenureYears) || 20,
        monthlyMaintenance: Number(maintenance) || 0,
        appreciationPct: Number(appreciation) || 0,
        monthlyRent: Number(monthlyRent) || 0,
        rentIncreasePct: Number(rentIncrease) || 0,
        sipReturnPct: Number(sipReturn) || 0,
        horizonYears: Number(horizonYears) || 15,
      }),
    [
      homePrice,
      downPaymentPct,
      loanRate,
      tenureYears,
      maintenance,
      appreciation,
      monthlyRent,
      rentIncrease,
      sipReturn,
      horizonYears,
    ]
  );

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-5">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
            <Home size={16} className="text-family-blue" aria-hidden="true" />
            <span>Rent vs. Buy Calculator</span>
          </h2>
          <p className="text-xs text-text-secondary">
            Compare owning a home vs. renting and investing the difference in SIP
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">Home Price (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={homePrice}
              onChange={(e) =>
                setHomePrice(sanitizeNumericInput(e.target.value, { maxDigits: 9 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-extrabold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Down Payment %</span>
            <input
              type="text"
              inputMode="numeric"
              value={downPaymentPct}
              onChange={(e) =>
                setDownPaymentPct(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Loan Rate (% p.a.)</span>
            <input
              type="text"
              inputMode="decimal"
              value={loanRate}
              onChange={(e) =>
                setLoanRate(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 2 })
                )
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Loan Tenure (yrs)</span>
            <input
              type="text"
              inputMode="numeric"
              value={tenureYears}
              onChange={(e) =>
                setTenureYears(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Maintenance / mo (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={maintenance}
              onChange={(e) =>
                setMaintenance(sanitizeNumericInput(e.target.value, { maxDigits: 6 }))
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Monthly Rent (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={monthlyRent}
              onChange={(e) =>
                setMonthlyRent(sanitizeNumericInput(e.target.value, { maxDigits: 7 }))
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Rent Hike (% / yr)</span>
            <input
              type="text"
              inputMode="decimal"
              value={rentIncrease}
              onChange={(e) =>
                setRentIncrease(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 2 })
                )
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Home Growth (% / yr)</span>
            <input
              type="text"
              inputMode="decimal"
              value={appreciation}
              onChange={(e) =>
                setAppreciation(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 2 })
                )
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">SIP Return (% / yr)</span>
            <input
              type="text"
              inputMode="decimal"
              value={sipReturn}
              onChange={(e) =>
                setSipReturn(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 2 })
                )
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-text-secondary">Stay Duration</span>
            <span className="font-bold tabular-nums text-text-primary">{horizonYears} years</span>
          </div>
          <input
            type="range"
            min={3}
            max={30}
            value={Math.min(Math.max(Number(horizonYears) || 15, 3), 30)}
            onChange={(e) => setHorizonYears(e.target.value)}
            className="vaulto-slider w-full"
          />
        </label>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-7">
        <div className="flex items-start gap-2.5 rounded-2xl bg-deep-green-container/85 p-3.5 text-deep-green">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">
              {res.winner === 'Tie' ? 'Virtually Equal' : `${res.winner} Wins After ${horizonYears} Years`}
            </p>
            <p className="text-xs font-medium tabular-nums">
              {res.winner === 'Tie'
                ? 'Both options build almost identical net wealth.'
                : `Ahead by ${formatRupees(res.difference)} · ${
                    res.breakevenYear
                      ? `Buying overtakes at Year ${res.breakevenYear}`
                      : 'Renting stays ahead for the full horizon'
                  }`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Buy Net Worth</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-family-blue sm:text-base">
              {formatCompactInr(res.buyNetWorth)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Rent + SIP</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-saffron-dark sm:text-base">
              {formatCompactInr(res.rentNetWorth)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Home EMI</p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-text-primary sm:text-base">
              {formatRupees(res.monthlyEmi)}
            </p>
          </div>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={res.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis
                tickFormatter={(v) => formatCompactInr(Number(v))}
                tick={{ fontSize: 11, fill: '#94A3B8' }}
                width={58}
              />
              <Tooltip
                formatter={(val) => formatRupees(Number(val ?? 0))}
                contentStyle={{
                  backgroundColor: 'rgba(20, 21, 39, 0.94)',
                  border: 'none',
                  borderRadius: 12,
                  color: '#fff',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="buyNetWorth"
                name="Buy Net Worth"
                stroke="#3A86FF"
                fill="rgba(58,134,255,0.18)"
                strokeWidth={2.2}
              />
              <Area
                type="monotone"
                dataKey="rentNetWorth"
                name="Rent + SIP"
                stroke="#FF6B00"
                fill="rgba(255,107,0,0.16)"
                strokeWidth={2.2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <p className="text-[11px] text-text-secondary tabular-nums">
          Down payment: {formatRupees(res.downPayment)} · Excludes stamp duty, registration, and capital gains tax.
        </p>
      </section>
    </div>
  );
};

// ── 2. CTC to In-Hand Salary Breakdown ────────────────────────────────────────
interface CtcSalaryToolProps {
  onApplyTakeHome?: (monthlyInHand: number) => void;
}

export const CtcSalaryTool: React.FC<CtcSalaryToolProps> = ({ onApplyTakeHome }) => {
  const { showToast } = useVaulto();
  const [annualCtc, setAnnualCtc] = useState('1500000');
  const [basicPct, setBasicPct] = useState('40');
  const [bonus, setBonus] = useState('100000');
  const [pfMode, setPfMode] = useState<'capped' | 'full12'>('capped');
  const [includeGratuity, setIncludeGratuity] = useState(true);
  const [ptMonthly, setPtMonthly] = useState('200');
  const [regime, setRegime] = useState<'new' | 'old'>('new');
  const [oldDeductions, setOldDeductions] = useState('200000');
  const [copied, setCopied] = useState(false);

  const res = useMemo(
    () =>
      calculateCtcBreakdown({
        annualCtc: Number(annualCtc) || 0,
        basicPct: Number(basicPct) || 40,
        pfMode,
        includeGratuity,
        annualBonus: Number(bonus) || 0,
        professionalTaxMonthly: Number(ptMonthly) || 0,
        regime,
        oldRegimeDeductions: Number(oldDeductions) || 0,
      }),
    [annualCtc, basicPct, bonus, pfMode, includeGratuity, ptMonthly, regime, oldDeductions]
  );

  const handleCopy = async () => {
    const summary = [
      `CTC Breakdown (${regime === 'new' ? 'New' : 'Old'} Regime, FY 2025-26)`,
      `Annual CTC: ${formatRupees(res.annualCtc)}`,
      `Est. Monthly In-Hand: ${formatRupees(res.monthlyInHand)}`,
      `Monthly Gross Cash: ${formatRupees(res.monthlyGross)}`,
      `Monthly Employee PF: ${formatRupees(res.employeePfMonthly)}`,
      `Monthly Tax (TDS): ${formatRupees(res.monthlyIncomeTax)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      showToast('Copied salary breakdown');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <Briefcase size={16} className="text-saffron" aria-hidden="true" />
              <span>CTC to In-Hand Salary</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Estimate monthly take-home pay for FY 2025-26 (India)
            </p>
          </div>
          <AnimatedSegmentedTabs
            ariaLabel="Tax regime"
            size="sm"
            variant="subtle"
            activeId={regime}
            onChange={setRegime}
            items={[
              { id: 'new', label: 'New Regime' },
              { id: 'old', label: 'Old Regime' },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">Annual CTC (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={annualCtc}
              onChange={(e) =>
                setAnnualCtc(sanitizeNumericInput(e.target.value, { maxDigits: 9 }))
              }
              className="glass-input h-11 rounded-xl px-3.5 text-base font-extrabold tabular-nums text-text-primary outline-none focus:border-saffron"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Basic % of Fixed</span>
            <input
              type="text"
              inputMode="numeric"
              value={basicPct}
              onChange={(e) =>
                setBasicPct(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Annual Variable / Bonus (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={bonus}
              onChange={(e) =>
                setBonus(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">EPF Rule</span>
            <select
              value={pfMode}
              onChange={(e) => setPfMode(e.target.value as 'capped' | 'full12')}
              className="glass-input h-10 rounded-xl px-3 text-xs font-bold text-text-primary outline-none"
            >
              <option value="capped">Capped (₹1,800/mo)</option>
              <option value="full12">Full 12% of Basic</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Prof. Tax (₹/mo)</span>
            <input
              type="text"
              inputMode="numeric"
              value={ptMonthly}
              onChange={(e) =>
                setPtMonthly(sanitizeNumericInput(e.target.value, { maxDigits: 4 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-text-primary">
            <input
              type="checkbox"
              checked={includeGratuity}
              onChange={(e) => setIncludeGratuity(e.target.checked)}
              className="h-4 w-4 accent-[#FF6B00]"
            />
            <span>Gratuity included inside CTC (4.81% of Basic)</span>
          </label>
          {regime === 'old' && (
            <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
              <span>Extra Deductions (₹):</span>
              <input
                type="text"
                inputMode="numeric"
                value={oldDeductions}
                onChange={(e) =>
                  setOldDeductions(sanitizeNumericInput(e.target.value, { maxDigits: 7 }))
                }
                className="glass-input h-9 w-28 rounded-lg px-2.5 text-xs font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
          )}
        </div>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-5">
        <div className="glass-dark flex flex-col gap-1.5 rounded-2xl p-5 text-white">
          <p className="text-xs text-white/65">Estimated Monthly In-Hand</p>
          <p className="privacy-amt text-3xl font-extrabold tabular-nums text-emerald-300">
            {formatRupees(res.monthlyInHand)}
          </p>
          <p className="text-xs text-white/75 tabular-nums">
            {formatRupees(res.annualInHand)}/yr · {res.takeHomeRatioPct}% of CTC
          </p>
        </div>

        <div className="flex flex-col divide-y divide-divider rounded-2xl border border-divider bg-card-bg/60 text-xs tabular-nums">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-text-secondary">Monthly Gross Cash</span>
            <span className="font-bold text-text-primary">{formatRupees(res.monthlyGross)}</span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-text-secondary">Employee PF / mo</span>
            <span className="font-bold text-text-primary">-{formatRupees(res.employeePfMonthly)}</span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-text-secondary">Income Tax (TDS) / mo</span>
            <span className="font-bold text-text-primary">-{formatRupees(res.monthlyIncomeTax)}</span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-text-secondary">Prof. Tax / mo</span>
            <span className="font-bold text-text-primary">
              -{formatRupees(res.professionalTaxAnnual / 12)}
            </span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-text-secondary">Employer PF + Gratuity / yr</span>
            <span className="font-bold text-text-secondary">
              {formatRupees(res.employerPfAnnual + res.gratuityAnnual)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="glass-panel-subtle flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-text-primary hover:bg-surface-variant"
          >
            {copied ? <Check size={14} className="text-deep-green" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          {onApplyTakeHome && (
            <button
              type="button"
              disabled={res.monthlyInHand <= 0}
              onClick={() => onApplyTakeHome(res.monthlyInHand)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141527] px-3 text-xs font-bold text-white hover:bg-saffron disabled:opacity-50 dark:bg-saffron dark:hover:bg-saffron-light"
            >
              <RefreshCw size={13} />
              <span>Use in 50/30/20</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};

// ── 3. Retirement / FIRE Runway ───────────────────────────────────────────────
export const FireRunwayTool: React.FC = () => {
  const { totalSpent, showToast } = useVaulto();
  const [monthlyExpense, setMonthlyExpense] = useState('45000');
  const [currentAge, setCurrentAge] = useState('28');
  const [currentCorpus, setCurrentCorpus] = useState('500000');
  const [monthlyInv, setMonthlyInv] = useState('35000');
  const [annualReturn, setAnnualReturn] = useState('11');
  const [inflation, setInflation] = useState('6');
  const [swr, setSwr] = useState('4');

  const res = useMemo(
    () =>
      calculateFirePlan({
        monthlyExpense: Number(monthlyExpense) || 0,
        currentAge: Number(currentAge) || 28,
        currentCorpus: Number(currentCorpus) || 0,
        monthlyInvestment: Number(monthlyInv) || 0,
        annualReturnPct: Number(annualReturn) || 0,
        inflationPct: Number(inflation) || 0,
        safeWithdrawalRatePct: Number(swr) || 4,
      }),
    [monthlyExpense, currentAge, currentCorpus, monthlyInv, annualReturn, inflation, swr]
  );

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <Flame size={16} className="text-saffron" aria-hidden="true" />
              <span>Retirement &amp; FIRE Runway</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Estimate your financial independence target &amp; timeline
            </p>
          </div>
          {totalSpent > 0 && (
            <button
              type="button"
              onClick={() => {
                setMonthlyExpense(String(Math.round(totalSpent)));
                showToast('Synced spend from current month', 'info');
              }}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-saffron/30 bg-saffron/10 px-2.5 text-xs font-bold text-saffron-dark hover:bg-saffron/20"
            >
              <RefreshCw size={11} />
              <span>Use Spend</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Monthly Expense (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={monthlyExpense}
              onChange={(e) =>
                setMonthlyExpense(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Current Age</span>
            <input
              type="text"
              inputMode="numeric"
              value={currentAge}
              onChange={(e) =>
                setCurrentAge(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Current Savings (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={currentCorpus}
              onChange={(e) =>
                setCurrentCorpus(sanitizeNumericInput(e.target.value, { maxDigits: 10 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Monthly Invest (₹)</span>
            <input
              type="text"
              inputMode="numeric"
              value={monthlyInv}
              onChange={(e) =>
                setMonthlyInv(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Return (% / yr)</span>
            <input
              type="text"
              inputMode="decimal"
              value={annualReturn}
              onChange={(e) =>
                setAnnualReturn(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 2 })
                )
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">Inflation (% / yr)</span>
            <input
              type="text"
              inputMode="decimal"
              value={inflation}
              onChange={(e) =>
                setInflation(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 2 })
                )
              }
              className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-text-secondary">Safe Withdrawal Rate</span>
            <span className="font-bold tabular-nums text-text-primary">
              {swr || 4}% ({Math.round(100 / Math.max(Number(swr) || 4, 2))}× annual spend)
            </span>
          </div>
          <input
            type="range"
            min={2.5}
            max={6}
            step={0.5}
            value={Math.min(Math.max(Number(swr) || 4, 2.5), 6)}
            onChange={(e) => setSwr(e.target.value)}
            className="vaulto-slider w-full"
          />
        </label>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-7">
        <div className="glass-dark flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-white">
          <div>
            <p className="text-xs text-white/65">Today&apos;s FIRE Target Corpus</p>
            <p className="privacy-amt mt-0.5 text-3xl font-extrabold tabular-nums">
              {formatCompactInr(res.todayFireNumber)}
            </p>
            <p className="mt-1 text-xs text-white/70 tabular-nums">
              {res.progressPct}% funded · Real return ~{res.realReturnPct}%/yr
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/65">Estimated Runway</p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-emerald-300">
              {res.yearsToFire === null
                ? '50+ yrs'
                : res.yearsToFire === 0
                ? 'Reached!'
                : `${res.yearsToFire} yrs`}
            </p>
            {res.fireAge !== null && (
              <p className="text-xs text-white/75 tabular-nums">Target age {res.fireAge}</p>
            )}
          </div>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={res.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis
                dataKey="label"
                tickFormatter={(v) => `Age ${v}`}
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <YAxis
                tickFormatter={(v) => formatCompactInr(Number(v))}
                tick={{ fontSize: 11, fill: '#94A3B8' }}
                width={58}
              />
              <Tooltip
                labelFormatter={(l) => `Age ${l}`}
                formatter={(val) => formatRupees(Number(val ?? 0))}
                contentStyle={{
                  backgroundColor: 'rgba(20, 21, 39, 0.94)',
                  border: 'none',
                  borderRadius: 12,
                  color: '#fff',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="corpus"
                name="Projected Corpus"
                stroke="#1B8A4E"
                fill="rgba(27,138,78,0.2)"
                strokeWidth={2.2}
              />
              <Area
                type="monotone"
                dataKey="target"
                name="Inflation-Adjusted Target"
                stroke="#FF6B00"
                fill="rgba(255,107,0,0.08)"
                strokeDasharray="4 4"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <p className="text-[11px] text-text-secondary">
          Assumes monthly investments step up with inflation each year to maintain real savings effort.
        </p>
      </section>
    </div>
  );
};
