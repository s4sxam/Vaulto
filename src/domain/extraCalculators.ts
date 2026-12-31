/**
 * Pure financial calculators for Vaulto's extended tool suite:
 * Subscription Audit, Rent vs. Buy, CTC to In-Hand Salary (FY 2025-26),
 * Retirement / FIRE Runway, and Credit Card Fee & Cashback Check.
 */

import { Reminder } from '../types/models';
import { addAmounts, roundAmount } from './money';
import { calculateIndianTaxFY2526 } from './calculators';

// ── 1. Subscription & Recurring Bill Audit ────────────────────────────────────
export interface SubscriptionItem {
  id: string;
  title: string;
  amount: number;
  frequency: 'MONTHLY' | 'WEEKLY';
  categoryName: string;
  monthlyEquivalent: number;
  annualCost: number;
}

export interface SubscriptionAuditResult {
  items: SubscriptionItem[];
  totalMonthly: number;
  totalAnnual: number;
  keptMonthly: number;
  keptAnnual: number;
  savedMonthly: number;
  savedAnnual: number;
  canceledCount: number;
  topDrain: SubscriptionItem | null;
}

const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

export function analyzeSubscriptions(
  reminders: readonly Reminder[],
  excludedIds: ReadonlySet<string>
): SubscriptionAuditResult {
  const items: SubscriptionItem[] = [];

  for (const r of reminders) {
    if (r.frequency === 'ONCE' || r.completed) continue;
    const safeAmount = Number.isFinite(r.amount) && r.amount > 0 ? r.amount : 0;
    if (safeAmount <= 0) continue;

    const annualCost =
      r.frequency === 'WEEKLY'
        ? roundAmount(safeAmount * WEEKS_PER_YEAR)
        : roundAmount(safeAmount * MONTHS_PER_YEAR);
    const monthlyEquivalent = roundAmount(annualCost / MONTHS_PER_YEAR);

    items.push({
      id: r.id,
      title: r.title,
      amount: roundAmount(safeAmount),
      frequency: r.frequency,
      categoryName: r.categoryName || 'Bill',
      monthlyEquivalent,
      annualCost,
    });
  }

  items.sort((a, b) => b.annualCost - a.annualCost);

  const totalAnnual = items.reduce((sum, i) => addAmounts(sum, i.annualCost), 0);
  const totalMonthly = roundAmount(totalAnnual / MONTHS_PER_YEAR);

  let keptAnnual = 0;
  let savedAnnual = 0;
  let canceledCount = 0;

  for (const item of items) {
    if (excludedIds.has(item.id)) {
      savedAnnual = addAmounts(savedAnnual, item.annualCost);
      canceledCount += 1;
    } else {
      keptAnnual = addAmounts(keptAnnual, item.annualCost);
    }
  }

  return {
    items,
    totalMonthly,
    totalAnnual,
    keptMonthly: roundAmount(keptAnnual / MONTHS_PER_YEAR),
    keptAnnual,
    savedMonthly: roundAmount(savedAnnual / MONTHS_PER_YEAR),
    savedAnnual,
    canceledCount,
    topDrain: items[0] ?? null,
  };
}

// ── 2. Rent vs. Buy Calculator ────────────────────────────────────────────────
export interface RentVsBuyInput {
  homePrice: number;
  downPaymentPct: number;
  loanRatePct: number;
  loanTenureYears: number;
  monthlyMaintenance: number;
  appreciationPct: number;
  monthlyRent: number;
  rentIncreasePct: number;
  sipReturnPct: number;
  horizonYears: number;
}

export interface RentVsBuyPoint {
  year: string;
  yearNum: number;
  buyNetWorth: number;
  rentNetWorth: number;
}

export interface RentVsBuyResult {
  downPayment: number;
  loanPrincipal: number;
  monthlyEmi: number;
  buyNetWorth: number;
  rentNetWorth: number;
  difference: number;
  winner: 'Buy' | 'Rent + SIP' | 'Tie';
  breakevenYear: number | null;
  totalRentPaid: number;
  totalBuyCashOut: number;
  points: RentVsBuyPoint[];
}

export function compareRentVsBuy(input: RentVsBuyInput): RentVsBuyResult {
  const homePrice = Math.max(Number.isFinite(input.homePrice) ? input.homePrice : 0, 0);
  const dpPct = Math.min(Math.max(Number.isFinite(input.downPaymentPct) ? input.downPaymentPct : 0, 0), 100);
  const loanRate = Math.max(Number.isFinite(input.loanRatePct) ? input.loanRatePct : 0, 0);
  const tenureYears = Math.min(Math.max(Math.round(Number.isFinite(input.loanTenureYears) ? input.loanTenureYears : 20), 1), 40);
  const maintenance = Math.max(Number.isFinite(input.monthlyMaintenance) ? input.monthlyMaintenance : 0, 0);
  const appr = Math.max(Number.isFinite(input.appreciationPct) ? input.appreciationPct : 0, 0) / 100;
  const startRent = Math.max(Number.isFinite(input.monthlyRent) ? input.monthlyRent : 0, 0);
  const rentGrowth = Math.max(Number.isFinite(input.rentIncreasePct) ? input.rentIncreasePct : 0, 0) / 100;
  const sipAnnual = Math.max(Number.isFinite(input.sipReturnPct) ? input.sipReturnPct : 0, 0) / 100;
  const horizonYears = Math.min(Math.max(Math.round(Number.isFinite(input.horizonYears) ? input.horizonYears : 15), 1), 40);

  const downPayment = homePrice * (dpPct / 100);
  const loanPrincipal = Math.max(homePrice - downPayment, 0);
  const loanMonths = tenureYears * 12;
  const monthlyLoanRate = loanRate / 100 / 12;
  const monthlyEmi =
    loanPrincipal <= 0
      ? 0
      : monthlyLoanRate === 0
      ? loanPrincipal / loanMonths
      : (loanPrincipal * monthlyLoanRate * Math.pow(1 + monthlyLoanRate, loanMonths)) /
        (Math.pow(1 + monthlyLoanRate, loanMonths) - 1);

  const monthlySipRate = sipAnnual / 12;
  let remainingLoan = loanPrincipal;
  let rentPortfolio = downPayment;
  let buySurplusPortfolio = 0; // if renting becomes costlier than buying later
  let totalRentPaid = 0;
  let totalBuyCashOut = downPayment;
  let breakevenYear: number | null = null;

  const points: RentVsBuyPoint[] = [];

  for (let y = 1; y <= horizonYears; y++) {
    const currentMonthlyRent = startRent * Math.pow(1 + rentGrowth, y - 1);
    const currentMonthlyMaint = maintenance * Math.pow(1 + rentGrowth * 0.6, y - 1);

    for (let m = 1; m <= 12; m++) {
      const monthIndex = (y - 1) * 12 + m;
      const emiThisMonth = monthIndex <= loanMonths && remainingLoan > 0 ? monthlyEmi : 0;

      if (emiThisMonth > 0) {
        const interest = remainingLoan * monthlyLoanRate;
        const principalPaid = Math.min(Math.max(emiThisMonth - interest, 0), remainingLoan);
        remainingLoan = Math.max(remainingLoan - principalPaid, 0);
      }

      const buyCost = emiThisMonth + currentMonthlyMaint;
      totalBuyCashOut += buyCost;
      totalRentPaid += currentMonthlyRent;

      rentPortfolio *= 1 + monthlySipRate;
      buySurplusPortfolio *= 1 + monthlySipRate;

      const delta = buyCost - currentMonthlyRent;
      if (delta >= 0) {
        rentPortfolio += delta;
      } else {
        buySurplusPortfolio += -delta;
      }
    }

    const propertyValue = homePrice * Math.pow(1 + appr, y);
    const buyNetWorth = Math.round(propertyValue - remainingLoan + buySurplusPortfolio);
    const rentNetWorth = Math.round(rentPortfolio);

    if (breakevenYear === null && buyNetWorth >= rentNetWorth && homePrice > 0) {
      breakevenYear = y;
    }

    points.push({
      year: `Y${y}`,
      yearNum: y,
      buyNetWorth,
      rentNetWorth,
    });
  }

  const last = points[points.length - 1] ?? { buyNetWorth: 0, rentNetWorth: 0 };
  const diff = Math.abs(last.buyNetWorth - last.rentNetWorth);
  const winner: RentVsBuyResult['winner'] =
    diff < 1000 ? 'Tie' : last.buyNetWorth > last.rentNetWorth ? 'Buy' : 'Rent + SIP';

  return {
    downPayment: roundAmount(downPayment),
    loanPrincipal: roundAmount(loanPrincipal),
    monthlyEmi: roundAmount(monthlyEmi),
    buyNetWorth: last.buyNetWorth,
    rentNetWorth: last.rentNetWorth,
    difference: diff,
    winner,
    breakevenYear,
    totalRentPaid: roundAmount(totalRentPaid),
    totalBuyCashOut: roundAmount(totalBuyCashOut),
    points,
  };
}

// ── 3. CTC to In-Hand Salary Breakdown (India FY 2025-26) ─────────────────────
export interface CtcInput {
  annualCtc: number;
  basicPct: number;
  pfMode: 'capped' | 'full12';
  includeGratuity: boolean;
  annualBonus: number;
  professionalTaxMonthly: number;
  regime: 'new' | 'old';
  oldRegimeDeductions?: number;
}

export interface CtcBreakdownResult {
  annualCtc: number;
  annualGrossCash: number;
  monthlyGross: number;
  employerPfAnnual: number;
  gratuityAnnual: number;
  employeePfAnnual: number;
  employeePfMonthly: number;
  professionalTaxAnnual: number;
  annualIncomeTax: number;
  monthlyIncomeTax: number;
  monthlyInHand: number;
  annualInHand: number;
  monthlyDeductions: number;
  takeHomeRatioPct: number;
}

const EPF_STATUTORY_MONTHLY_CAP = 1800; // 12% of ₹15,000 basic wage ceiling

export function calculateCtcBreakdown(input: CtcInput): CtcBreakdownResult {
  const ctc = Math.max(Number.isFinite(input.annualCtc) ? input.annualCtc : 0, 0);
  const basicPct = Math.min(Math.max(Number.isFinite(input.basicPct) ? input.basicPct : 40, 20), 70);
  const bonus = Math.min(Math.max(Number.isFinite(input.annualBonus) ? input.annualBonus : 0, 0), ctc);
  const ptMonthly = Math.max(Number.isFinite(input.professionalTaxMonthly) ? input.professionalTaxMonthly : 0, 0);

  const fixedCtc = Math.max(ctc - bonus, 0);
  const basicAnnual = fixedCtc * (basicPct / 100);

  // Gratuity is 4.81% of Basic pay if included in CTC
  const gratuityAnnual = input.includeGratuity ? basicAnnual * 0.0481 : 0;

  const fullPfAnnual = basicAnnual * 0.12;
  const employerPfAnnual =
    input.pfMode === 'capped'
      ? Math.min(fullPfAnnual, EPF_STATUTORY_MONTHLY_CAP * 12)
      : fullPfAnnual;
  const employeePfAnnual = employerPfAnnual;

  const annualGrossCash = Math.max(ctc - employerPfAnnual - gratuityAnnual, 0);
  const taxResult = calculateIndianTaxFY2526({
    annualIncome: annualGrossCash,
    sec80C: input.regime === 'old' ? Math.min(employeePfAnnual + (input.oldRegimeDeductions ?? 0), 150000) : 0,
    sec80D: 0,
    nps: 0,
    hraOrLoan: input.regime === 'old' ? Math.max((input.oldRegimeDeductions ?? 0) - 150000, 0) : 0,
  });

  const annualIncomeTax = input.regime === 'new' ? taxResult.newTax : taxResult.oldTax;
  const professionalTaxAnnual = ptMonthly * 12;
  const annualDeductions = employeePfAnnual + professionalTaxAnnual + annualIncomeTax;
  const annualInHand = Math.max(annualGrossCash - annualDeductions, 0);

  return {
    annualCtc: roundAmount(ctc),
    annualGrossCash: roundAmount(annualGrossCash),
    monthlyGross: roundAmount(annualGrossCash / 12),
    employerPfAnnual: roundAmount(employerPfAnnual),
    gratuityAnnual: roundAmount(gratuityAnnual),
    employeePfAnnual: roundAmount(employeePfAnnual),
    employeePfMonthly: roundAmount(employeePfAnnual / 12),
    professionalTaxAnnual: roundAmount(professionalTaxAnnual),
    annualIncomeTax: roundAmount(annualIncomeTax),
    monthlyIncomeTax: roundAmount(annualIncomeTax / 12),
    monthlyInHand: roundAmount(annualInHand / 12),
    annualInHand: roundAmount(annualInHand),
    monthlyDeductions: roundAmount(annualDeductions / 12),
    takeHomeRatioPct: ctc > 0 ? Math.round((annualInHand / ctc) * 1000) / 10 : 0,
  };
}

// ── 4. Retirement / FIRE Runway Calculator ────────────────────────────────────
export interface FireInput {
  monthlyExpense: number;
  currentCorpus: number;
  monthlyInvestment: number;
  annualReturnPct: number;
  inflationPct: number;
  safeWithdrawalRatePct: number;
  currentAge: number;
}

export interface FirePoint {
  age: number;
  label: string;
  corpus: number;
  target: number;
}

export interface FireResult {
  todayFireNumber: number;
  realReturnPct: number;
  yearsToFire: number | null;
  fireAge: number | null;
  fireTargetAtGoal: number;
  progressPct: number;
  points: FirePoint[];
}

export function calculateFirePlan(input: FireInput): FireResult {
  const monthlyExpense = Math.max(Number.isFinite(input.monthlyExpense) ? input.monthlyExpense : 0, 0);
  const currentCorpus = Math.max(Number.isFinite(input.currentCorpus) ? input.currentCorpus : 0, 0);
  const monthlyInv = Math.max(Number.isFinite(input.monthlyInvestment) ? input.monthlyInvestment : 0, 0);
  const nomReturn = Math.max(Number.isFinite(input.annualReturnPct) ? input.annualReturnPct : 0, 0) / 100;
  const infl = Math.max(Number.isFinite(input.inflationPct) ? input.inflationPct : 0, 0) / 100;
  const swr = Math.min(Math.max(Number.isFinite(input.safeWithdrawalRatePct) ? input.safeWithdrawalRatePct : 4, 2), 8) / 100;
  const startAge = Math.min(Math.max(Math.round(Number.isFinite(input.currentAge) ? input.currentAge : 28), 18), 75);

  const todayFireNumber = monthlyExpense > 0 ? (monthlyExpense * 12) / swr : 0;
  const realReturn = ((1 + nomReturn) / (1 + infl)) - 1;
  const progressPct = todayFireNumber > 0 ? Math.min(Math.round((currentCorpus / todayFireNumber) * 100), 100) : 0;

  if (todayFireNumber <= 0) {
    return {
      todayFireNumber: 0,
      realReturnPct: Math.round(realReturn * 1000) / 10,
      yearsToFire: null,
      fireAge: null,
      fireTargetAtGoal: 0,
      progressPct: 0,
      points: [],
    };
  }

  let corpus = currentCorpus;
  let target = todayFireNumber;
  let yearsToFire: number | null = corpus >= target ? 0 : null;
  let fireTargetAtGoal = corpus >= target ? todayFireNumber : 0;
  const monthlyNomReturn = nomReturn / 12;
  const MAX_YEARS = 50;
  const points: FirePoint[] = [
    { age: startAge, label: `${startAge}`, corpus: Math.round(corpus), target: Math.round(target) },
  ];

  for (let y = 1; y <= MAX_YEARS; y++) {
    // Adjust annual SIP contribution with inflation so real savings effort stays constant
    const annualInvMonth = monthlyInv * Math.pow(1 + infl, y - 1);
    for (let m = 0; m < 12; m++) {
      corpus = corpus * (1 + monthlyNomReturn) + annualInvMonth;
    }
    target = todayFireNumber * Math.pow(1 + infl, y);

    if (yearsToFire === null && corpus >= target) {
      yearsToFire = y;
      fireTargetAtGoal = target;
    }

    points.push({
      age: startAge + y,
      label: `${startAge + y}`,
      corpus: Math.round(corpus),
      target: Math.round(target),
    });

    if (yearsToFire !== null && y >= Math.min(yearsToFire + 4, MAX_YEARS)) {
      break;
    }
  }

  const trimmedPoints =
    yearsToFire === null && points.length > 31 ? points.slice(0, 31) : points;

  return {
    todayFireNumber: roundAmount(todayFireNumber),
    realReturnPct: Math.round(realReturn * 1000) / 10,
    yearsToFire,
    fireAge: yearsToFire !== null ? startAge + yearsToFire : null,
    fireTargetAtGoal: roundAmount(fireTargetAtGoal || target),
    progressPct,
    points: trimmedPoints,
  };
}

// ── 5. Credit Card Fee & Cashback Evaluator ───────────────────────────────────
export interface CreditCardInput {
  monthlySpend: number;
  rewardRatePct: number;
  annualFee: number;
  annualMilestoneBonus: number;
  feeWaiverSpend: number;
  gstOnFeePct?: number;
}

export interface CreditCardResult {
  annualSpend: number;
  grossRewards: number;
  effectiveFee: number;
  feeWaived: boolean;
  netBenefit: number;
  effectiveReturnPct: number;
  breakevenMonthlySpend: number;
  worthIt: boolean;
}

export function evaluateCreditCard(input: CreditCardInput): CreditCardResult {
  const monthlySpend = Math.max(Number.isFinite(input.monthlySpend) ? input.monthlySpend : 0, 0);
  const rewardRate = Math.max(Number.isFinite(input.rewardRatePct) ? input.rewardRatePct : 0, 0) / 100;
  const baseFee = Math.max(Number.isFinite(input.annualFee) ? input.annualFee : 0, 0);
  const gstPct = Math.max(Number.isFinite(input.gstOnFeePct ?? 18) ? (input.gstOnFeePct ?? 18) : 18, 0) / 100;
  const milestone = Math.max(Number.isFinite(input.annualMilestoneBonus) ? input.annualMilestoneBonus : 0, 0);
  const waiverThreshold = Math.max(Number.isFinite(input.feeWaiverSpend) ? input.feeWaiverSpend : 0, 0);

  const annualSpend = monthlySpend * 12;
  const feeWithGst = baseFee * (1 + gstPct);
  const feeWaived = waiverThreshold > 0 && annualSpend >= waiverThreshold;
  const effectiveFee = feeWaived ? 0 : feeWithGst;
  const grossRewards = annualSpend * rewardRate + milestone;
  const netBenefit = grossRewards - effectiveFee;
  const effectiveReturnPct = annualSpend > 0 ? Math.round((netBenefit / annualSpend) * 10000) / 100 : 0;
  const breakevenMonthlySpend = rewardRate > 0 ? feeWithGst / rewardRate / 12 : 0;

  return {
    annualSpend: roundAmount(annualSpend),
    grossRewards: roundAmount(grossRewards),
    effectiveFee: roundAmount(effectiveFee),
    feeWaived,
    netBenefit: roundAmount(netBenefit),
    effectiveReturnPct,
    breakevenMonthlySpend: roundAmount(breakevenMonthlySpend),
    worthIt: netBenefit >= 0,
  };
}
