/**
 * Pure financial calculators extracted from UI components for exactness and unit testing.
 * Handles SIP, Lump Sum, Emergency Fund, Savings Goal, FD/RD, Indian Income Tax (FY 2025-26),
 * Loan Prepayment, and Multi-Debt Snowball vs Avalanche (with unpayable-debt detection).
 */

import { roundAmount } from './money';

export interface SipPoint {
  year: string;
  invested: number;
  value: number;
}

export interface SipResult {
  invested: number;
  total: number;
  returns: number;
  multiplier: number;
  points: SipPoint[];
}

export function calculateSipOrLumpSum(
  mode: 'sip' | 'lumpsum',
  amount: number,
  annualRatePct: number,
  years: number
): SipResult {
  const p = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const annual = Number.isFinite(annualRatePct) && annualRatePct > 0 ? annualRatePct / 100 : 0;
  const safeYears = Number.isFinite(years) && years >= 1 ? Math.min(Math.round(years), 60) : 1;
  const r = annual / 12;
  const points: SipPoint[] = [];

  for (let y = 1; y <= safeYears; y++) {
    const n = y * 12;
    if (mode === 'sip') {
      const invested = p * n;
      const val = r === 0 ? invested : p * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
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
}

export interface FdRdResult {
  invested: number;
  interest: number;
  maturity: number;
}

export function calculateFdRd(
  kind: 'fd' | 'rd',
  amount: number,
  annualRatePct: number,
  tenureMonths: number,
  compoundingPerYear: number
): FdRdResult {
  const p = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const r = Number.isFinite(annualRatePct) && annualRatePct > 0 ? annualRatePct / 100 : 0;
  const nMonths = Number.isFinite(tenureMonths) && tenureMonths >= 1 ? Math.round(tenureMonths) : 1;
  const k = Number.isFinite(compoundingPerYear) && compoundingPerYear >= 1 ? compoundingPerYear : 4;
  const tYears = nMonths / 12;

  if (kind === 'fd') {
    const maturity = p * Math.pow(1 + r / k, k * tYears);
    const roundedMaturity = roundAmount(maturity);
    return {
      invested: roundAmount(p),
      interest: Math.max(roundAmount(roundedMaturity - roundAmount(p)), 0),
      maturity: roundedMaturity,
    };
  }

  let maturity = 0;
  for (let i = 0; i < nMonths; i++) {
    const remainingYears = (nMonths - i) / 12;
    maturity += p * Math.pow(1 + r / k, k * remainingYears);
  }
  const invested = roundAmount(p * nMonths);
  const roundedMaturity = roundAmount(maturity);
  return {
    invested,
    interest: Math.max(roundAmount(roundedMaturity - invested), 0),
    maturity: roundedMaturity,
  };
}

export function calcProgressiveTax(
  taxable: number,
  slabs: readonly { upto: number; rate: number }[]
): number {
  let remaining = Number.isFinite(taxable) && taxable > 0 ? taxable : 0;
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

export interface IndianTaxResult {
  newTaxable: number;
  newTax: number;
  oldTaxable: number;
  oldTax: number;
  diff: number;
  winner: 'New Regime' | 'Old Regime';
  marginalReliefApplied: boolean;
}

/**
 * India Income Tax Estimator for FY 2025-26 (AY 2026-27), salaried individual.
 * Includes Section 87A rebate AND marginal relief for New Regime above ₹12L taxable.
 */
export function calculateIndianTaxFY2526(input: {
  annualIncome: number;
  sec80C: number;
  sec80D: number;
  nps: number;
  hraOrLoan: number;
}): IndianTaxResult {
  const gross = Number.isFinite(input.annualIncome) && input.annualIncome > 0 ? input.annualIncome : 0;
  const d80c = Math.min(Math.max(Number.isFinite(input.sec80C) ? input.sec80C : 0, 0), 150000);
  const d80d = Math.min(Math.max(Number.isFinite(input.sec80D) ? input.sec80D : 0, 0), 100000);
  const dNps = Math.min(Math.max(Number.isFinite(input.nps) ? input.nps : 0, 0), 50000);
  const dHra = Math.max(Number.isFinite(input.hraOrLoan) ? input.hraOrLoan : 0, 0);

  // New Regime FY 2025-26 (std deduction ₹75k, rebate u/s 87A up to ₹12L taxable + marginal relief)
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
  let marginalReliefApplied = false;
  if (newTaxable <= 1200000) {
    newBase = 0;
  } else {
    const excessOver12L = newTaxable - 1200000;
    if (newBase > excessOver12L) {
      newBase = excessOver12L;
      marginalReliefApplied = true;
    }
  }
  const newTax = Math.round(newBase * 1.04); // 4% health & education cess

  // Old Regime (std deduction ₹50k + deductions, rebate up to ₹5L taxable)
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
  return { newTaxable, newTax, oldTaxable, oldTax, diff, winner, marginalReliefApplied };
}

export interface DebtItemInput {
  id: string;
  name: string;
  balance: number;
  apr: number;
  minPayment: number;
}

export interface MultiDebtResult {
  months: number;
  totalInterest: number;
  order: string[];
  unpayable: boolean;
}

/**
 * Multi-debt payoff simulation using paise precision and explicit unpayable detection.
 */
export function simulateMultiDebt(
  debts: readonly DebtItemInput[],
  extraMonthly: number,
  strategy: 'avalanche' | 'snowball'
): MultiDebtResult {
  const list = debts
    .filter((d) => Number.isFinite(d.balance) && d.balance > 0 && Number.isFinite(d.minPayment) && d.minPayment > 0)
    .map((d) => ({
      ...d,
      balPaise: Math.round(d.balance * 100),
      minPaise: Math.round(d.minPayment * 100),
      monthlyRate: Math.max(Number.isFinite(d.apr) ? d.apr : 0, 0) / 100 / 12,
    }));

  if (list.length === 0) {
    return { months: 0, totalInterest: 0, order: [], unpayable: false };
  }

  const sortedNames = [...list]
    .sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr : a.balPaise - b.balPaise))
    .map((d) => d.name);

  const extraPaise = Math.round(Math.max(Number.isFinite(extraMonthly) ? extraMonthly : 0, 0) * 100);
  const MAX_MONTHS = 600;
  let months = 0;
  let totalInterestPaise = 0;

  while (months < MAX_MONTHS && list.some((d) => d.balPaise > 0)) {
    months += 1;
    let pool = extraPaise;

    for (const d of list) {
      if (d.balPaise <= 0) continue;
      const interestPaise = Math.round(d.balPaise * d.monthlyRate);
      totalInterestPaise += interestPaise;
      d.balPaise += interestPaise;
    }

    for (const d of list) {
      if (d.balPaise <= 0) continue;
      const pay = Math.min(d.minPaise, d.balPaise);
      d.balPaise -= pay;
      if (d.balPaise === 0) {
        pool += d.minPaise - pay;
      }
    }

    const ordered = list
      .filter((d) => d.balPaise > 0)
      .sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr : a.balPaise - b.balPaise));

    for (const d of ordered) {
      if (pool <= 0) break;
      const pay = Math.min(pool, d.balPaise);
      d.balPaise -= pay;
      pool -= pay;
    }
  }

  const unpayable = list.some((d) => d.balPaise > 0);
  return {
    months,
    totalInterest: Math.round(totalInterestPaise / 100),
    order: sortedNames,
    unpayable,
  };
}

export interface PrepaymentResult {
  emi: number;
  baseInterest: number;
  newInterest: number;
  interestSaved: number;
  monthsSaved: number;
  newMonths: number;
}

export interface PrepaymentOptions {
  extraAnnualEmiCount?: number;
  oneTimeLumpSum?: number;
}

export function calculateLoanPrepayment(
  principal: number,
  annualRatePct: number,
  tenureYears: number,
  extraMonthly: number,
  options: PrepaymentOptions = {}
): PrepaymentResult {
  const p = Number.isFinite(principal) && principal > 0 ? principal : 0;
  const r = Math.max(Number.isFinite(annualRatePct) ? annualRatePct : 0, 0) / 100 / 12;
  const n = Math.max(Math.round((Number.isFinite(tenureYears) ? tenureYears : 0) * 12), 1);
  const extra = Math.max(Number.isFinite(extraMonthly) ? extraMonthly : 0, 0);
  const extraAnnualCount = Math.max(
    Math.min(Math.round(Number.isFinite(options.extraAnnualEmiCount ?? 0) ? (options.extraAnnualEmiCount ?? 0) : 0), 12),
    0
  );
  const lumpSum = Math.max(Number.isFinite(options.oneTimeLumpSum ?? 0) ? (options.oneTimeLumpSum ?? 0) : 0, 0);

  if (p <= 0) {
    return { emi: 0, baseInterest: 0, newInterest: 0, interestSaved: 0, monthsSaved: 0, newMonths: 0 };
  }

  const emi = r === 0 ? p / n : (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const baseInterest = Math.max(emi * n - p, 0);

  let balPaise = Math.max(Math.round((p - lumpSum) * 100), 0);
  const paymentPaise = Math.round((emi + extra) * 100);
  const annualBonusPaise = Math.round(emi * extraAnnualCount * 100);
  let newMonths = 0;
  let newInterestPaise = 0;
  while (balPaise > 0 && newMonths < 600) {
    newMonths += 1;
    const intrPaise = Math.round(balPaise * r);
    newInterestPaise += intrPaise;
    const thisMonthPayment =
      newMonths % 12 === 0 ? paymentPaise + annualBonusPaise : paymentPaise;
    balPaise = Math.max(balPaise + intrPaise - thisMonthPayment, 0);
  }
  const newInterest = newInterestPaise / 100;

  return {
    emi: roundAmount(emi),
    baseInterest: roundAmount(baseInterest),
    newInterest: roundAmount(newInterest),
    interestSaved: Math.max(roundAmount(baseInterest - newInterest), 0),
    monthsSaved: Math.max(n - newMonths, 0),
    newMonths,
  };
}
