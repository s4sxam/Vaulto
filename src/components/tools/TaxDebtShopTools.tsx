import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useVaulto } from '../../context/VaultoContext';
import { formatRupees } from '../../utils/formatters';

function calcProgressiveTax(
  taxable: number,
  slabs: { upto: number; rate: number }[]
): number {
  let remaining = Math.max(taxable, 0);
  let prev = 0;
  let tax = 0;
  for (const s of slabs) {
    if (remaining <= 0) break;
    const width = Math.min(remaining, s.upto - prev);
    tax += width * s.rate;
    remaining -= width;
    prev = s.upto;
  }
  return tax;
}

// ── 4. Income Tax Estimator (India Old vs New Regime — FY 2025-26) ────────────
export const TaxEstimatorTool: React.FC = () => {
  const { totalIncome, showToast } = useVaulto();
  const [annualIncome, setAnnualIncome] = useState(
    totalIncome > 0 ? String(Math.round(totalIncome * 12)) : '1200000'
  );
  const [sec80C, setSec80C] = useState('150000');
  const [sec80D, setSec80D] = useState('25000');
  const [nps, setNps] = useState('50000');
  const [hraOrLoan, setHraOrLoan] = useState('120000');

  const calc = useMemo(() => {
    const gross = Math.max(Number(annualIncome) || 0, 0);
    const d80c = Math.min(Math.max(Number(sec80C) || 0, 0), 150000);
    const d80d = Math.min(Math.max(Number(sec80D) || 0, 0), 100000);
    const dNps = Math.min(Math.max(Number(nps) || 0, 0), 50000);
    const dHra = Math.max(Number(hraOrLoan) || 0, 0);

    // New Regime FY 2025-26 (std deduction ₹75k, rebate u/s 87A up to ₹12L taxable)
    const newTaxable = Math.max(gross - 75000, 0);
    let newBase = calcProgressiveTax(newTaxable, [
      { upto: 400000, rate: 0 },
      { upto: 800000, rate: 0.05 },
      { upto: 1200000, rate: 0.1 },
      { upto: 1600000, rate: 0.15 },
      { upto: 2000000, rate: 0.2 },
      { upto: 2400000, rate: 0.25 },
      { upto: Infinity, rate: 0.3 },
    ]);
    if (newTaxable <= 1200000) newBase = 0;
    const newTax = Math.round(newBase * 1.04); // 4% cess

    // Old Regime (std deduction ₹50k + chapter VI-A deductions, rebate up to ₹5L)
    const oldDeductions = 50000 + d80c + d80d + dNps + dHra;
    const oldTaxable = Math.max(gross - oldDeductions, 0);
    let oldBase = calcProgressiveTax(oldTaxable, [
      { upto: 250000, rate: 0 },
      { upto: 500000, rate: 0.05 },
      { upto: 1000000, rate: 0.2 },
      { upto: Infinity, rate: 0.3 },
    ]);
    if (oldTaxable <= 500000) oldBase = 0;
    const oldTax = Math.round(oldBase * 1.04);

    const diff = Math.abs(oldTax - newTax);
    const winner = newTax <= oldTax ? 'New Regime' : 'Old Regime';
    return { newTaxable, newTax, oldTaxable, oldTax, diff, winner };
  }, [annualIncome, sec80C, sec80D, nps, hraOrLoan]);

  const maxTax = Math.max(calc.newTax, calc.oldTax, 1);

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-text-primary">
              Income Tax Estimator (FY 2025-26)
            </h2>
            <p className="text-xs text-text-secondary">
              Compare India&apos;s Old vs. New tax regimes including 4% cess (salaried)
            </p>
          </div>
          {totalIncome > 0 && (
            <button
              type="button"
              onClick={() => {
                setAnnualIncome(String(Math.round(totalIncome * 12)));
                showToast('Prefilled from monthly income × 12', 'info');
              }}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-deep-green/25 bg-deep-green/10 px-2.5 text-xs font-bold text-deep-green hover:bg-deep-green/18"
            >
              <RefreshCw size={11} />
              <span>Use Income × 12</span>
            </button>
          )}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-secondary">
            Gross Annual Income (₹)
          </span>
          <input
            type="number"
            min="0"
            step="10000"
            value={annualIncome}
            onChange={(e) => setAnnualIncome(e.target.value)}
            className="glass-input h-11 rounded-xl px-3.5 text-base font-extrabold tabular-nums text-text-primary outline-none"
          />
        </label>

        <p className="text-xs font-semibold text-text-secondary">
          Old Regime Deductions (optional)
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">80C (max ₹1.5L)</span>
            <input
              type="number"
              min="0"
              max="150000"
              value={sec80C}
              onChange={(e) => setSec80C(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">80D Health Insurance</span>
            <input
              type="number"
              min="0"
              max="100000"
              value={sec80D}
              onChange={(e) => setSec80D(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">NPS 80CCD(1B) (max ₹50k)</span>
            <input
              type="number"
              min="0"
              max="50000"
              value={nps}
              onChange={(e) => setNps(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">HRA / Home Loan Int.</span>
            <input
              type="number"
              min="0"
              value={hraOrLoan}
              onChange={(e) => setHraOrLoan(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-5">
        <div className="flex items-start gap-2.5 rounded-2xl bg-deep-green-container/85 p-3.5 text-deep-green">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">{calc.winner} Wins</p>
            <p className="text-xs font-medium tabular-nums">
              {calc.diff === 0
                ? 'Both regimes result in identical tax.'
                : `Saves ${formatRupees(calc.diff)} per year (${formatRupees(calc.diff / 12)}/mo)`}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-bold text-text-primary">New Regime</span>
              <span className="privacy-amt font-extrabold tabular-nums text-text-primary">
                {formatRupees(calc.newTax)}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-family-blue/15">
              <div
                className="h-full rounded-full bg-family-blue transition-all duration-300"
                style={{ width: `${(calc.newTax / maxTax) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-text-secondary tabular-nums">
              Taxable: {formatRupees(calc.newTaxable)} · {formatRupees(calc.newTax / 12)}/mo
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-bold text-text-primary">Old Regime</span>
              <span className="privacy-amt font-extrabold tabular-nums text-text-primary">
                {formatRupees(calc.oldTax)}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-saffron/15">
              <div
                className="h-full rounded-full bg-saffron transition-all duration-300"
                style={{ width: `${(calc.oldTax / maxTax) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-text-secondary tabular-nums">
              Taxable: {formatRupees(calc.oldTaxable)} · {formatRupees(calc.oldTax / 12)}/mo
            </p>
          </div>
        </div>

        <p className="text-[11px] text-text-secondary">
          Estimate only. Excludes surcharge, marginal relief, and special-rate capital gains.
        </p>
      </section>
    </div>
  );
};

// ── 5. Debt Payoff & Prepayment Planner ───────────────────────────────────────
interface DebtItem {
  id: string;
  name: string;
  balance: number;
  apr: number;
  minPayment: number;
}

function simulateMultiDebt(
  debts: DebtItem[],
  extraMonthly: number,
  strategy: 'avalanche' | 'snowball'
): { months: number; totalInterest: number; order: string[] } {
  const list = debts
    .filter((d) => d.balance > 0 && d.minPayment > 0)
    .map((d) => ({ ...d, bal: d.balance }));
  if (list.length === 0) return { months: 0, totalInterest: 0, order: [] };

  const sortedNames = [...list]
    .sort((a, b) =>
      strategy === 'avalanche' ? b.apr - a.apr : a.balance - b.balance
    )
    .map((d) => d.name);

  let months = 0;
  let totalInterest = 0;
  while (months < 600 && list.some((d) => d.bal > 0.5)) {
    months++;
    let pool = Math.max(extraMonthly, 0);

    // Accrue interest
    for (const d of list) {
      if (d.bal <= 0) continue;
      const interest = (d.bal * d.apr) / 100 / 12;
      totalInterest += interest;
      d.bal += interest;
    }

    // Minimum payments first
    for (const d of list) {
      if (d.bal <= 0) continue;
      const pay = Math.min(d.minPayment, d.bal);
      d.bal -= pay;
      if (d.bal < 0.5) {
        pool += d.minPayment - pay;
        d.bal = 0;
      }
    }

    // Direct extra pool by strategy
    const ordered = list
      .filter((d) => d.bal > 0)
      .sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr : a.bal - b.bal));
    for (const d of ordered) {
      if (pool <= 0) break;
      const pay = Math.min(pool, d.bal);
      d.bal -= pay;
      pool -= pay;
    }
  }

  return { months, totalInterest: Math.round(totalInterest), order: sortedNames };
}

export const DebtPayoffTool: React.FC = () => {
  const [mode, setMode] = useState<'prepay' | 'multi'>('prepay');

  // Single loan prepayment
  const [principal, setPrincipal] = useState('1000000');
  const [rate, setRate] = useState('9.5');
  const [tenureYears, setTenureYears] = useState('10');
  const [extraMonthly, setExtraMonthly] = useState('3000');

  // Multi-debt planner
  const [debts, setDebts] = useState<DebtItem[]>([
    { id: 'd1', name: 'Credit Card', balance: 45000, apr: 36, minPayment: 3000 },
    { id: 'd2', name: 'Personal Loan', balance: 150000, apr: 14, minPayment: 6500 },
  ]);
  const [debtExtra, setDebtExtra] = useState('5000');

  const prepay = useMemo(() => {
    const p = Math.max(Number(principal) || 0, 0);
    const r = Math.max(Number(rate) || 0, 0) / 100 / 12;
    const n = Math.max(Math.round((Number(tenureYears) || 0) * 12), 1);
    const extra = Math.max(Number(extraMonthly) || 0, 0);
    if (p <= 0) return { emi: 0, baseInterest: 0, newInterest: 0, interestSaved: 0, monthsSaved: 0, newMonths: 0 };

    const emi = r === 0 ? p / n : (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const baseInterest = Math.max(emi * n - p, 0);

    let bal = p;
    let newMonths = 0;
    let newInterest = 0;
    while (bal > 0.5 && newMonths < 600) {
      newMonths++;
      const intr = bal * r;
      newInterest += intr;
      bal = Math.max(bal + intr - (emi + extra), 0);
    }

    return {
      emi,
      baseInterest,
      newInterest,
      interestSaved: Math.max(baseInterest - newInterest, 0),
      monthsSaved: Math.max(n - newMonths, 0),
      newMonths,
    };
  }, [principal, rate, tenureYears, extraMonthly]);

  const multi = useMemo(() => {
    const extra = Math.max(Number(debtExtra) || 0, 0);
    return {
      avalanche: simulateMultiDebt(debts, extra, 'avalanche'),
      snowball: simulateMultiDebt(debts, extra, 'snowball'),
    };
  }, [debts, debtExtra]);

  return (
    <section className="animate-rise-in glass-panel flex flex-col gap-4 rounded-[24px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            Debt Payoff &amp; Prepayment Planner
          </h2>
          <p className="text-xs text-text-secondary">
            See interest saved from extra payments or compare Snowball vs. Avalanche
          </p>
        </div>
        <div className="glass-panel-subtle relative grid grid-cols-2 rounded-xl p-1">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#141527] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] dark:bg-saffron ${
              mode === 'multi' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            onClick={() => setMode('prepay')}
            className={`relative z-10 h-8 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition-colors duration-200 active:scale-[0.97] ${
              mode === 'prepay'
                ? 'text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Loan Prepay
          </button>
          <button
            type="button"
            onClick={() => setMode('multi')}
            className={`relative z-10 h-8 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition-colors duration-200 active:scale-[0.97] ${
              mode === 'multi'
                ? 'text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Snowball vs Avalanche
          </button>
        </div>
      </div>

      {mode === 'prepay' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Loan Balance (₹)
              </span>
              <input
                type="number"
                min="0"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Interest (% p.a.)
              </span>
              <input
                type="number"
                min="0"
                max="50"
                step="0.1"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Remaining Years
              </span>
              <input
                type="number"
                min="1"
                max="40"
                value={tenureYears}
                onChange={(e) => setTenureYears(e.target.value)}
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Extra / Month (₹)
              </span>
              <input
                type="number"
                min="0"
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(e.target.value)}
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
          </div>

          <div className="glass-dark flex flex-col justify-center gap-2 rounded-2xl p-4 text-white">
            <p className="text-xs text-white/65">Interest Saved by Prepaying</p>
            <p className="privacy-amt text-2xl font-extrabold tabular-nums text-emerald-300">
              {formatRupees(prepay.interestSaved)}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs text-white/80 tabular-nums">
              <span>{prepay.monthsSaved} months shorter</span>
              <span>Base EMI: {formatRupees(prepay.emi)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            {debts.map((d) => (
              <div
                key={d.id}
                className="glass-panel-subtle grid grid-cols-12 items-center gap-2 rounded-xl p-2.5"
              >
                <input
                  type="text"
                  value={d.name}
                  onChange={(e) =>
                    setDebts((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x))
                    )
                  }
                  placeholder="Debt"
                  className="glass-input col-span-4 h-9 rounded-lg px-2.5 text-xs font-semibold text-text-primary outline-none"
                />
                <input
                  type="number"
                  min="0"
                  value={d.balance}
                  onChange={(e) =>
                    setDebts((prev) =>
                      prev.map((x) =>
                        x.id === d.id ? { ...x, balance: Number(e.target.value) || 0 } : x
                      )
                    )
                  }
                  placeholder="Balance"
                  aria-label={`${d.name} balance`}
                  className="glass-input col-span-3 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={d.apr}
                  onChange={(e) =>
                    setDebts((prev) =>
                      prev.map((x) =>
                        x.id === d.id ? { ...x, apr: Number(e.target.value) || 0 } : x
                      )
                    )
                  }
                  placeholder="APR %"
                  aria-label={`${d.name} APR`}
                  className="glass-input col-span-2 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                />
                <input
                  type="number"
                  min="0"
                  value={d.minPayment}
                  onChange={(e) =>
                    setDebts((prev) =>
                      prev.map((x) =>
                        x.id === d.id
                          ? { ...x, minPayment: Number(e.target.value) || 0 }
                          : x
                      )
                    )
                  }
                  placeholder="Min/mo"
                  aria-label={`${d.name} minimum payment`}
                  className="glass-input col-span-2 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                />
                <button
                  type="button"
                  onClick={() => setDebts((prev) => prev.filter((x) => x.id !== d.id))}
                  aria-label={`Remove ${d.name}`}
                  className="col-span-1 flex h-8 w-8 items-center justify-center justify-self-end rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setDebts((prev) => [
                  ...prev,
                  {
                    id: `d_${Date.now()}`,
                    name: `Debt ${prev.length + 1}`,
                    balance: 50000,
                    apr: 18,
                    minPayment: 2500,
                  },
                ])
              }
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-divider bg-card-bg px-3 text-xs font-bold text-text-primary hover:bg-surface-variant"
            >
              <Plus size={13} />
              <span>Add Debt</span>
            </button>
            <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
              <span>Extra/mo (₹):</span>
              <input
                type="number"
                min="0"
                value={debtExtra}
                onChange={(e) => setDebtExtra(e.target.value)}
                className="glass-input h-9 w-28 rounded-lg px-2.5 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="glass-panel-subtle rounded-2xl p-4">
              <p className="text-xs font-bold text-deep-green">
                Avalanche (Highest APR First)
              </p>
              <p className="privacy-amt mt-1 text-xl font-extrabold tabular-nums text-text-primary">
                {formatRupees(multi.avalanche.totalInterest)} interest
              </p>
              <p className="text-xs text-text-secondary tabular-nums">
                Debt-free in {multi.avalanche.months} months
              </p>
              <p className="mt-1 truncate text-[11px] text-text-secondary">
                Order: {multi.avalanche.order.join(' → ')}
              </p>
            </div>
            <div className="glass-panel-subtle rounded-2xl p-4">
              <p className="text-xs font-bold text-family-blue">
                Snowball (Smallest Balance First)
              </p>
              <p className="privacy-amt mt-1 text-xl font-extrabold tabular-nums text-text-primary">
                {formatRupees(multi.snowball.totalInterest)} interest
              </p>
              <p className="text-xs text-text-secondary tabular-nums">
                Debt-free in {multi.snowball.months} months
              </p>
              <p className="mt-1 truncate text-[11px] text-text-secondary">
                Order: {multi.snowball.order.join(' → ')}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

// ── 6. Unit Price Comparator & Inflation Cost Projector ───────────────────────
interface PackItem {
  id: string;
  label: string;
  price: string;
  qty: string;
}

export const UnitPriceInflationTool: React.FC = () => {
  const [unitLabel, setUnitLabel] = useState<'g' | 'ml' | 'pcs'>('g');
  const [packs, setPacks] = useState<PackItem[]>([
    { id: 'p1', label: 'Small Pack', price: '110', qty: '250' },
    { id: 'p2', label: 'Family Pack', price: '380', qty: '1000' },
  ]);

  const [todayCost, setTodayCost] = useState('50000');
  const [inflationRate, setInflationRate] = useState('6');
  const [inflYears, setInflYears] = useState('10');

  const evaluated = useMemo(() => {
    const items = packs.map((p) => {
      const price = Math.max(Number(p.price) || 0, 0);
      const qty = Math.max(Number(p.qty) || 0, 0);
      const perUnit = price > 0 && qty > 0 ? price / qty : Infinity;
      return { ...p, perUnit, valid: Number.isFinite(perUnit) };
    });
    const best = items.reduce(
      (min, x) => (x.valid && x.perUnit < min ? x.perUnit : min),
      Infinity
    );
    const displayFactor = unitLabel === 'pcs' ? 1 : 100;
    const displayUnit = unitLabel === 'pcs' ? 'pc' : `100${unitLabel}`;
    return { items, best, displayFactor, displayUnit };
  }, [packs, unitLabel]);

  const inflFuture = useMemo(() => {
    const cost = Math.max(Number(todayCost) || 0, 0);
    const r = Math.max(Number(inflationRate) || 0, 0) / 100;
    const y = Math.max(Number(inflYears) || 0, 0);
    const future = cost * Math.pow(1 + r, y);
    const purchasingPower = future > 0 ? (cost / future) * cost : 0;
    return { future, purchasingPower, multiplier: cost > 0 ? future / cost : 1 };
  }, [todayCost, inflationRate, inflYears]);

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-2">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <Scale size={16} className="text-saffron" aria-hidden="true" />
              <span>Unit Price Comparator</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Compare pack sizes to find the lowest real price
            </p>
          </div>
          <select
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value as 'g' | 'ml' | 'pcs')}
            aria-label="Unit"
            className="glass-input h-8 rounded-lg px-2 text-xs font-bold text-text-primary outline-none"
          >
            <option value="g">g / kg</option>
            <option value="ml">ml / L</option>
            <option value="pcs">pcs</option>
          </select>
        </div>

        <div className="flex flex-col gap-2.5">
          {evaluated.items.map((item) => {
            const isBest =
              item.valid && Number.isFinite(evaluated.best) && item.perUnit === evaluated.best;
            const unitRate = item.valid ? item.perUnit * evaluated.displayFactor : 0;
            const extraPct =
              item.valid && Number.isFinite(evaluated.best) && evaluated.best > 0
                ? Math.round(((item.perUnit - evaluated.best) / evaluated.best) * 100)
                : 0;
            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-3 transition-colors ${
                  isBest
                    ? 'border-deep-green/40 bg-deep-green-container/45'
                    : 'glass-panel-subtle border-divider'
                }`}
              >
                <div className="grid grid-cols-12 items-center gap-2">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      setPacks((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, label: e.target.value } : x))
                      )
                    }
                    className="glass-input col-span-5 h-9 rounded-lg px-2.5 text-xs font-semibold text-text-primary outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={item.price}
                    onChange={(e) =>
                      setPacks((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, price: e.target.value } : x))
                      )
                    }
                    placeholder="₹"
                    aria-label={`${item.label} price`}
                    className="glass-input col-span-3 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={item.qty}
                    onChange={(e) =>
                      setPacks((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, qty: e.target.value } : x))
                      )
                    }
                    placeholder={unitLabel}
                    aria-label={`${item.label} quantity`}
                    className="glass-input col-span-3 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                  />
                  {packs.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPacks((prev) => prev.filter((x) => x.id !== item.id))}
                      aria-label={`Remove ${item.label}`}
                      className="col-span-1 flex h-8 w-8 items-center justify-center justify-self-end rounded-lg text-text-secondary hover:text-danger"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
                {item.valid && (
                  <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-text-primary">
                      ₹{unitRate.toFixed(2)} / {evaluated.displayUnit}
                    </span>
                    <span
                      className={`font-bold ${
                        isBest ? 'text-deep-green' : 'text-text-secondary'
                      }`}
                    >
                      {isBest ? 'Best Value' : `+${extraPct}% costlier`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {packs.length < 4 && (
          <button
            type="button"
            onClick={() =>
              setPacks((prev) => [
                ...prev,
                { id: `p_${Date.now()}`, label: `Option ${prev.length + 1}`, price: '', qty: '' },
              ])
            }
            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-divider bg-card-bg text-xs font-bold text-text-primary hover:bg-surface-variant"
          >
            <Plus size={13} />
            <span>Add Pack Option</span>
          </button>
        )}
      </section>

      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
            <TrendingUp size={16} className="text-family-blue" aria-hidden="true" />
            <span>Inflation Projector</span>
          </h2>
          <p className="text-xs text-text-secondary">
            See what today&apos;s expense will cost in future years
          </p>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-secondary">
            Today&apos;s Cost (₹)
          </span>
          <input
            type="number"
            min="0"
            value={todayCost}
            onChange={(e) => setTodayCost(e.target.value)}
            className="glass-input h-10 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Inflation (% / year)
            </span>
            <input
              type="number"
              min="0"
              max="30"
              step="0.5"
              value={inflationRate}
              onChange={(e) => setInflationRate(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">Years</span>
            <input
              type="number"
              min="1"
              max="50"
              value={inflYears}
              onChange={(e) => setInflYears(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <div className="glass-dark mt-auto flex flex-col gap-1.5 rounded-2xl p-4 text-white">
          <p className="text-xs text-white/65">Future Equivalent Cost</p>
          <p className="privacy-amt text-2xl font-extrabold tabular-nums">
            {formatRupees(inflFuture.future)}
          </p>
          <p className="text-xs text-white/75 tabular-nums">
            {inflFuture.multiplier.toFixed(2)}× today&apos;s price · Today&apos;s value shrinks to{' '}
            {formatRupees(inflFuture.purchasingPower)}
          </p>
        </div>
      </section>
    </div>
  );
};
