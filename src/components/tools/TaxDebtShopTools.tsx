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
import {
  calculateIndianTaxFY2526,
  calculateLoanPrepayment,
  DebtItemInput,
  simulateMultiDebt,
} from '../../domain/calculators';
import { formatRupees, sanitizeNumericInput } from '../../utils/formatters';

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

  const calc = useMemo(
    () =>
      calculateIndianTaxFY2526({
        annualIncome: Number(annualIncome) || 0,
        sec80C: Number(sec80C) || 0,
        sec80D: Number(sec80D) || 0,
        nps: Number(nps) || 0,
        hraOrLoan: Number(hraOrLoan) || 0,
      }),
    [annualIncome, sec80C, sec80D, nps, hraOrLoan]
  );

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
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={annualIncome}
            onChange={(e) =>
              setAnnualIncome(sanitizeNumericInput(e.target.value, { maxDigits: 9 }))
            }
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
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={sec80C}
              onChange={(e) =>
                setSec80C(sanitizeNumericInput(e.target.value, { maxDigits: 7 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">80D Health Insurance</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={sec80D}
              onChange={(e) =>
                setSec80D(sanitizeNumericInput(e.target.value, { maxDigits: 7 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">NPS 80CCD(1B) (max ₹50k)</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={nps}
              onChange={(e) =>
                setNps(sanitizeNumericInput(e.target.value, { maxDigits: 6 }))
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">HRA / Home Loan Int.</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={hraOrLoan}
              onChange={(e) =>
                setHraOrLoan(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
              }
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
          {calc.marginalReliefApplied
            ? 'New Regime Section 87A marginal relief applied (tax capped at income above ₹12L before cess). '
            : ''}
          Estimate only. Excludes surcharge and special-rate capital gains.
        </p>
      </section>
    </div>
  );
};

// ── 5. Debt Payoff & Prepayment Planner ───────────────────────────────────────
interface DebtDraft {
  id: string;
  name: string;
  balance: string;
  apr: string;
  minPayment: string;
}

export const DebtPayoffTool: React.FC = () => {
  const [mode, setMode] = useState<'prepay' | 'multi'>('prepay');

  // Single loan prepayment
  const [principal, setPrincipal] = useState('1000000');
  const [rate, setRate] = useState('9.5');
  const [tenureYears, setTenureYears] = useState('10');
  const [extraMonthly, setExtraMonthly] = useState('3000');
  const [extraAnnualEmi, setExtraAnnualEmi] = useState('0');
  const [lumpSum, setLumpSum] = useState('0');

  // Multi-debt planner
  const [debts, setDebts] = useState<DebtDraft[]>([
    { id: 'd1', name: 'Credit Card', balance: '45000', apr: '36', minPayment: '3000' },
    { id: 'd2', name: 'Personal Loan', balance: '150000', apr: '14', minPayment: '6500' },
  ]);
  const [debtExtra, setDebtExtra] = useState('5000');

  const prepay = useMemo(
    () =>
      calculateLoanPrepayment(
        Number(principal) || 0,
        Number(rate) || 0,
        Number(tenureYears) || 0,
        Number(extraMonthly) || 0,
        {
          extraAnnualEmiCount: Number(extraAnnualEmi) || 0,
          oneTimeLumpSum: Number(lumpSum) || 0,
        }
      ),
    [principal, rate, tenureYears, extraMonthly, extraAnnualEmi, lumpSum]
  );

  const multi = useMemo(() => {
    const extra = Math.max(Number(debtExtra) || 0, 0);
    const parsedDebts: DebtItemInput[] = debts.map((d) => ({
      id: d.id,
      name: d.name,
      balance: Math.max(Number(d.balance) || 0, 0),
      apr: Math.max(Number(d.apr) || 0, 0),
      minPayment: Math.max(Number(d.minPayment) || 0, 0),
    }));
    return {
      avalanche: simulateMultiDebt(parsedDebts, extra, 'avalanche'),
      snowball: simulateMultiDebt(parsedDebts, extra, 'snowball'),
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
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={principal}
                onChange={(e) =>
                  setPrincipal(sanitizeNumericInput(e.target.value, { maxDigits: 9 }))
                }
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Interest (% p.a.)
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={rate}
                onChange={(e) =>
                  setRate(
                    sanitizeNumericInput(e.target.value, {
                      allowDecimal: true,
                      maxDigits: 2,
                    })
                  )
                }
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Remaining Years
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="1"
                value={tenureYears}
                onChange={(e) =>
                  setTenureYears(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
                }
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Extra / Month (₹)
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={extraMonthly}
                onChange={(e) =>
                  setExtraMonthly(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
                }
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                One-time Lump Sum (₹)
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={lumpSum}
                onChange={(e) =>
                  setLumpSum(sanitizeNumericInput(e.target.value, { maxDigits: 9 }))
                }
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Extra EMIs / Year
              </span>
              <select
                value={extraAnnualEmi}
                onChange={(e) => setExtraAnnualEmi(e.target.value)}
                className="glass-input h-10 rounded-xl px-3 text-xs font-bold text-text-primary outline-none"
              >
                <option value="0">None</option>
                <option value="1">1 extra EMI / yr</option>
                <option value="2">2 extra EMIs / yr</option>
                <option value="3">3 extra EMIs / yr</option>
              </select>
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
                  type="text"
                  inputMode="numeric"
                  value={d.balance}
                  onChange={(e) => {
                    const next = sanitizeNumericInput(e.target.value, { maxDigits: 9 });
                    setDebts((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, balance: next } : x))
                    );
                  }}
                  placeholder="Balance"
                  aria-label={`${d.name} balance`}
                  className="glass-input col-span-3 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={d.apr}
                  onChange={(e) => {
                    const next = sanitizeNumericInput(e.target.value, {
                      allowDecimal: true,
                      maxDigits: 2,
                    });
                    setDebts((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, apr: next } : x))
                    );
                  }}
                  placeholder="APR %"
                  aria-label={`${d.name} APR`}
                  className="glass-input col-span-2 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={d.minPayment}
                  onChange={(e) => {
                    const next = sanitizeNumericInput(e.target.value, { maxDigits: 8 });
                    setDebts((prev) =>
                      prev.map((x) =>
                        x.id === d.id ? { ...x, minPayment: next } : x
                      )
                    );
                  }}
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
                    balance: '50000',
                    apr: '18',
                    minPayment: '2500',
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
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={debtExtra}
                onChange={(e) =>
                  setDebtExtra(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
                }
                className="glass-input h-9 w-28 rounded-lg px-2.5 text-sm font-bold tabular-nums text-text-primary outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="glass-panel-subtle rounded-2xl p-4">
              <p className="text-xs font-bold text-deep-green">
                Avalanche (Highest APR First)
              </p>
              {multi.avalanche.unpayable ? (
                <>
                  <p className="mt-1 text-base font-extrabold text-danger">
                    Payments too low
                  </p>
                  <p className="text-xs text-text-secondary">
                    Monthly payments do not clear these balances within 50 years. Increase minimum or extra payment.
                  </p>
                </>
              ) : (
                <>
                  <p className="privacy-amt mt-1 text-xl font-extrabold tabular-nums text-text-primary">
                    {formatRupees(multi.avalanche.totalInterest)} interest
                  </p>
                  <p className="text-xs text-text-secondary tabular-nums">
                    Debt-free in {multi.avalanche.months} months
                  </p>
                </>
              )}
              <p className="mt-1 truncate text-[11px] text-text-secondary">
                Order: {multi.avalanche.order.join(' → ')}
              </p>
            </div>
            <div className="glass-panel-subtle rounded-2xl p-4">
              <p className="text-xs font-bold text-family-blue">
                Snowball (Smallest Balance First)
              </p>
              {multi.snowball.unpayable ? (
                <>
                  <p className="mt-1 text-base font-extrabold text-danger">
                    Payments too low
                  </p>
                  <p className="text-xs text-text-secondary">
                    Monthly payments do not clear these balances within 50 years. Increase minimum or extra payment.
                  </p>
                </>
              ) : (
                <>
                  <p className="privacy-amt mt-1 text-xl font-extrabold tabular-nums text-text-primary">
                    {formatRupees(multi.snowball.totalInterest)} interest
                  </p>
                  <p className="text-xs text-text-secondary tabular-nums">
                    Debt-free in {multi.snowball.months} months
                  </p>
                </>
              )}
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
                    type="text"
                    inputMode="decimal"
                    value={item.price}
                    onChange={(e) => {
                      const next = sanitizeNumericInput(e.target.value, {
                        allowDecimal: true,
                        maxDigits: 7,
                      });
                      setPacks((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, price: next } : x))
                      );
                    }}
                    placeholder="₹"
                    aria-label={`${item.label} price`}
                    className="glass-input col-span-3 h-9 rounded-lg px-2 text-xs font-bold tabular-nums text-text-primary outline-none"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={item.qty}
                    onChange={(e) => {
                      const next = sanitizeNumericInput(e.target.value, {
                        allowDecimal: true,
                        maxDigits: 7,
                      });
                      setPacks((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, qty: next } : x))
                      );
                    }}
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
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={todayCost}
            onChange={(e) =>
              setTodayCost(sanitizeNumericInput(e.target.value, { maxDigits: 8 }))
            }
            className="glass-input h-10 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Inflation (% / year)
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={inflationRate}
              onChange={(e) =>
                setInflationRate(
                  sanitizeNumericInput(e.target.value, {
                    allowDecimal: true,
                    maxDigits: 2,
                  })
                )
              }
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">Years</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="1"
              value={inflYears}
              onChange={(e) =>
                setInflYears(sanitizeNumericInput(e.target.value, { maxDigits: 2 }))
              }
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
