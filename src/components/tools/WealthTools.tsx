import React, { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck, Target, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useVaulto } from '../../context/VaultoContext';
import { formatRupees } from '../../utils/formatters';

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(20, 21, 39, 0.94)',
  border: 'none',
  borderRadius: 12,
  color: '#fff',
  fontSize: 12,
};

function shortRupee(val: number): string {
  if (val >= 10_000_000) return `₹${(val / 10_000_000).toFixed(1)}Cr`;
  if (val >= 100_000) return `₹${(val / 100_000).toFixed(1)}L`;
  if (val >= 1000) return `₹${Math.round(val / 1000)}k`;
  return `₹${Math.round(val)}`;
}

// ── 1. SIP / Mutual Fund & Lump-Sum Compound Calculator ───────────────────────
export const SipCalculator: React.FC = () => {
  const { darkMode } = useVaulto();
  const [mode, setMode] = useState<'sip' | 'lumpsum'>('sip');
  const [amount, setAmount] = useState('10000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState(10);

  const result = useMemo(() => {
    const p = Math.max(Number(amount) || 0, 0);
    const annual = Math.max(Number(rate) || 0, 0) / 100;
    const r = annual / 12;
    const points: { year: string; invested: number; value: number }[] = [];

    for (let y = 1; y <= years; y++) {
      const n = y * 12;
      if (mode === 'sip') {
        const invested = p * n;
        const val =
          r === 0 ? invested : p * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
        points.push({
          year: `Y${y}`,
          invested: Math.round(invested),
          value: Math.round(val),
        });
      } else {
        const val = p * Math.pow(1 + annual, y);
        points.push({
          year: `Y${y}`,
          invested: Math.round(p),
          value: Math.round(val),
        });
      }
    }

    const last = points[points.length - 1] ?? { invested: 0, value: 0 };
    const returns = Math.max(last.value - last.invested, 0);
    const multiplier = last.invested > 0 ? last.value / last.invested : 0;
    return { invested: last.invested, total: last.value, returns, multiplier, points };
  }, [mode, amount, rate, years]);

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <TrendingUp size={16} className="text-deep-green" aria-hidden="true" />
              <span>SIP &amp; Compounding</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Project long-term wealth from monthly SIPs or a one-time deposit
            </p>
          </div>
        </div>

        <div className="glass-panel-subtle relative grid grid-cols-2 rounded-xl p-1">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#141527] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] dark:bg-saffron ${
              mode === 'lumpsum' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          {(['sip', 'lumpsum'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setAmount(m === 'sip' ? '10000' : '200000');
              }}
              className={`relative z-10 h-8 rounded-lg text-xs font-bold transition-colors duration-200 active:scale-[0.97] ${
                mode === m
                  ? 'text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {m === 'sip' ? 'Monthly SIP' : 'Lump Sum'}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-secondary">
            {mode === 'sip' ? 'Monthly Investment (₹)' : 'One-Time Amount (₹)'}
          </span>
          <input
            type="number"
            min="0"
            max="100000000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="glass-input h-11 rounded-xl px-3.5 text-base font-extrabold tabular-nums text-text-primary outline-none focus:border-deep-green"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-secondary">
            Expected Return (% p.a.)
          </span>
          <input
            type="number"
            min="0"
            max="40"
            step="0.5"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-deep-green"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-text-secondary">Time Horizon</span>
            <span className="font-extrabold tabular-nums text-text-primary">
              {years} {years === 1 ? 'Year' : 'Years'}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={40}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            className="vaulto-slider w-full"
          />
        </div>

        <div className="glass-dark flex flex-col gap-2 rounded-2xl p-4 text-white">
          <p className="text-xs text-white/65">Estimated Corpus</p>
          <p className="privacy-amt text-2xl font-extrabold tabular-nums">
            {formatRupees(result.total)}
          </p>
          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs text-white/75 tabular-nums">
            <span>Invested: {shortRupee(result.invested)}</span>
            <span className="font-bold text-emerald-300">
              {result.multiplier.toFixed(2)}× growth
            </span>
          </div>
        </div>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-7">
        <div>
          <h3 className="text-sm font-bold text-text-primary">Growth Projection</h3>
          <p className="text-xs text-text-secondary">
            Invested principal vs. compounded value year by year
          </p>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={result.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="sipValueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1B8A4E" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#1B8A4E" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="sipInvestGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3A86FF" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#3A86FF" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="year"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: darkMode ? '#A6AAC4' : '#6B6B8A' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={52}
                tickFormatter={shortRupee}
                tick={{ fontSize: 10, fill: darkMode ? '#A6AAC4' : '#6B6B8A' }}
              />
              <Tooltip
                formatter={(val, name) => [
                  formatRupees(Number(val ?? 0)),
                  name === 'value' ? 'Total Value' : 'Invested',
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#1B8A4E"
                strokeWidth={2.5}
                fill="url(#sipValueGrad)"
              />
              <Area
                type="monotone"
                dataKey="invested"
                stroke="#3A86FF"
                strokeWidth={2}
                fill="url(#sipInvestGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Invested</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-family-blue">
              {formatRupees(result.invested)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Est. Returns</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-deep-green">
              {formatRupees(result.returns)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Total Value</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-text-primary">
              {formatRupees(result.total)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── 2. Emergency Fund & Savings Goal Calculator ───────────────────────────────
export const EmergencyGoalCalculator: React.FC = () => {
  const { totalSpent, showToast } = useVaulto();
  const [monthlyExp, setMonthlyExp] = useState(
    totalSpent > 0 ? String(Math.round(totalSpent)) : '30000'
  );
  const [runwayMonths, setRunwayMonths] = useState(6);
  const [currentSaved, setCurrentSaved] = useState('50000');

  const [goalAmount, setGoalAmount] = useState('250000');
  const [goalSaved, setGoalSaved] = useState('40000');
  const [goalMonths, setGoalMonths] = useState('18');
  const [goalReturn, setGoalReturn] = useState('7');

  const emergency = useMemo(() => {
    const exp = Math.max(Number(monthlyExp) || 0, 0);
    const saved = Math.max(Number(currentSaved) || 0, 0);
    const target = exp * runwayMonths;
    const shortfall = Math.max(target - saved, 0);
    const pct = target > 0 ? Math.min((saved / target) * 100, 100) : 0;
    const currentRunway = exp > 0 ? saved / exp : 0;
    return { target, shortfall, pct, currentRunway };
  }, [monthlyExp, runwayMonths, currentSaved]);

  const goal = useMemo(() => {
    const target = Math.max(Number(goalAmount) || 0, 0);
    const saved = Math.max(Number(goalSaved) || 0, 0);
    const n = Math.max(Math.round(Number(goalMonths) || 0), 1);
    const r = Math.max(Number(goalReturn) || 0, 0) / 100 / 12;
    const fvSaved = saved * Math.pow(1 + r, n);
    const remaining = Math.max(target - fvSaved, 0);
    const monthlyNeeded =
      remaining <= 0
        ? 0
        : r === 0
        ? remaining / n
        : (remaining * r) / (Math.pow(1 + r, n) - 1);
    return { target, remaining, monthlyNeeded, n };
  }, [goalAmount, goalSaved, goalMonths, goalReturn]);

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-2">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <ShieldCheck size={16} className="text-family-blue" aria-hidden="true" />
              <span>Emergency Fund</span>
            </h2>
            <p className="text-xs text-text-secondary">
              How many months of essential expenses you have covered
            </p>
          </div>
          {totalSpent > 0 && (
            <button
              type="button"
              onClick={() => {
                setMonthlyExp(String(Math.round(totalSpent)));
                showToast('Synced from this month spend', 'info');
              }}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-family-blue/25 bg-family-blue/10 px-2.5 text-xs font-bold text-family-blue hover:bg-family-blue/18"
            >
              <RefreshCw size={11} />
              <span>Use Spend</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Monthly Spend (₹)
            </span>
            <input
              type="number"
              min="0"
              value={monthlyExp}
              onChange={(e) => setMonthlyExp(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Saved Now (₹)
            </span>
            <input
              type="number"
              min="0"
              value={currentSaved}
              onChange={(e) => setCurrentSaved(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-text-secondary">Target Runway</span>
            <span className="font-extrabold tabular-nums text-text-primary">
              {runwayMonths} Months
            </span>
          </div>
          <input
            type="range"
            min={3}
            max={12}
            value={runwayMonths}
            onChange={(e) => setRunwayMonths(Number(e.target.value))}
            className="vaulto-slider w-full"
          />
        </div>

        <div className="glass-dark flex flex-col gap-2.5 rounded-2xl p-4 text-white">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-white/65">Target Safety Net</p>
              <p className="privacy-amt text-2xl font-extrabold tabular-nums">
                {formatRupees(emergency.target)}
              </p>
            </div>
            <div className="text-right text-xs tabular-nums">
              <p className="text-white/65">Current Runway</p>
              <p className="font-bold text-white">
                {emergency.currentRunway.toFixed(1)} mo
              </p>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${emergency.pct}%` }}
            />
          </div>
          <p className="text-xs text-white/80 tabular-nums">
            {emergency.shortfall > 0
              ? `Short by ${formatRupees(emergency.shortfall)} (${Math.round(emergency.pct)}% ready)`
              : 'Fully funded for your target runway!'}
          </p>
        </div>
      </section>

      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
            <Target size={16} className="text-saffron" aria-hidden="true" />
            <span>Savings Goal Planner</span>
          </h2>
          <p className="text-xs text-text-secondary">
            Calculate the monthly contribution needed to hit a target date
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">Goal (₹)</span>
            <input
              type="number"
              min="0"
              value={goalAmount}
              onChange={(e) => setGoalAmount(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Already Saved (₹)
            </span>
            <input
              type="number"
              min="0"
              value={goalSaved}
              onChange={(e) => setGoalSaved(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Months to Goal
            </span>
            <input
              type="number"
              min="1"
              max="360"
              value={goalMonths}
              onChange={(e) => setGoalMonths(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Est. Return (% p.a.)
            </span>
            <input
              type="number"
              min="0"
              max="30"
              step="0.5"
              value={goalReturn}
              onChange={(e) => setGoalReturn(e.target.value)}
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
        </div>

        <div className="glass-dark mt-auto flex flex-col gap-1 rounded-2xl p-4 text-white">
          <p className="text-xs text-white/65">Monthly Saving Needed</p>
          <p className="privacy-amt text-2xl font-extrabold tabular-nums">
            {formatRupees(goal.monthlyNeeded)}
            <span className="text-xs font-medium text-white/65"> /mo</span>
          </p>
          <p className="text-xs text-white/75 tabular-nums">
            {goal.monthlyNeeded <= 0
              ? 'Your existing savings already reach this goal.'
              : `For ${goal.n} months to reach ${formatRupees(goal.target)}`}
          </p>
        </div>
      </section>
    </div>
  );
};

// ── 3. FD / RD Maturity Calculator ────────────────────────────────────────────
export const FdRdCalculator: React.FC = () => {
  const [kind, setKind] = useState<'fd' | 'rd'>('fd');
  const [amount, setAmount] = useState('100000');
  const [rate, setRate] = useState('7.25');
  const [tenureMonths, setTenureMonths] = useState('24');
  const [compounding, setCompounding] = useState<'4' | '12' | '1'>('4');

  const res = useMemo(() => {
    const p = Math.max(Number(amount) || 0, 0);
    const r = Math.max(Number(rate) || 0, 0) / 100;
    const nMonths = Math.max(Math.round(Number(tenureMonths) || 0), 1);
    const tYears = nMonths / 12;

    if (kind === 'fd') {
      const k = Number(compounding);
      const maturity = p * Math.pow(1 + r / k, k * tYears);
      const interest = Math.max(maturity - p, 0);
      return { invested: p, interest, maturity };
    }

    // Standard Indian RD formula (quarterly compounding by default)
    const k = Number(compounding);
    let maturity = 0;
    for (let i = 0; i < nMonths; i++) {
      const remainingYears = (nMonths - i) / 12;
      maturity += p * Math.pow(1 + r / k, k * remainingYears);
    }
    const invested = p * nMonths;
    const interest = Math.max(maturity - invested, 0);
    return { invested, interest, maturity };
  }, [kind, amount, rate, tenureMonths, compounding]);

  const chartData = [
    { name: 'Deposited', value: Math.round(res.invested), color: '#3A86FF' },
    { name: 'Interest', value: Math.round(res.interest), color: '#1B8A4E' },
  ];

  return (
    <div className="animate-rise-in grid grid-cols-1 gap-5 md:grid-cols-12">
      <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5 md:col-span-7">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            FD &amp; RD Maturity Calculator
          </h2>
          <p className="text-xs text-text-secondary">
            Estimate Fixed Deposit and Recurring Deposit returns with compounding
          </p>
        </div>

        <div className="glass-panel-subtle relative grid grid-cols-2 rounded-xl p-1">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#141527] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] dark:bg-saffron ${
              kind === 'rd' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          {(['fd', 'rd'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                setAmount(k === 'fd' ? '100000' : '5000');
              }}
              className={`relative z-10 h-8 rounded-lg text-xs font-bold transition-colors duration-200 active:scale-[0.97] ${
                kind === k
                  ? 'text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {k === 'fd' ? 'Fixed Deposit (FD)' : 'Recurring Deposit (RD)'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              {kind === 'fd' ? 'Deposit Amount (₹)' : 'Monthly Deposit (₹)'}
            </span>
            <input
              type="number"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Interest Rate (% p.a.)
            </span>
            <input
              type="number"
              min="0"
              max="25"
              step="0.05"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Tenure (Months)
            </span>
            <input
              type="number"
              min="1"
              max="240"
              value={tenureMonths}
              onChange={(e) => setTenureMonths(e.target.value)}
              className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-secondary">
              Compounding
            </span>
            <select
              value={compounding}
              onChange={(e) => setCompounding(e.target.value as '4' | '12' | '1')}
              className="glass-input h-11 rounded-xl px-3 text-sm font-bold text-text-primary outline-none"
            >
              <option value="4">Quarterly</option>
              <option value="12">Monthly</option>
              <option value="1">Yearly</option>
            </select>
          </label>
        </div>

        <div className="glass-dark flex items-center justify-between rounded-2xl p-4 text-white">
          <div>
            <p className="text-xs text-white/65">Maturity Value</p>
            <p className="privacy-amt mt-0.5 text-2xl font-extrabold tabular-nums">
              {formatRupees(res.maturity)}
            </p>
          </div>
          <div className="text-right text-xs text-white/75 tabular-nums">
            <p>Interest Earned</p>
            <p className="privacy-amt mt-0.5 text-sm font-bold text-emerald-300">
              +{formatRupees(res.interest)}
            </p>
          </div>
        </div>
      </section>

      <section className="glass-panel flex flex-col justify-between gap-4 rounded-[24px] p-5 md:col-span-5">
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={3}
                stroke="none"
              >
                {chartData.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val) => formatRupees(Number(val ?? 0))}
                contentStyle={TOOLTIP_STYLE}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Deposited</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-family-blue">
              {formatRupees(res.invested)}
            </p>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3">
            <p className="text-text-secondary">Interest</p>
            <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-deep-green">
              {formatRupees(res.interest)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
