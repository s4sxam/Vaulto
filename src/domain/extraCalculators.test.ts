import { describe, expect, it } from 'vitest';
import {
  analyzeSubscriptions,
  calculateCtcBreakdown,
  calculateFirePlan,
  compareRentVsBuy,
  evaluateCreditCard,
} from './extraCalculators';
import { Reminder } from '../types/models';

const makeReminder = (overrides: Partial<Reminder>): Reminder => ({
  id: overrides.id ?? 'r1',
  title: overrides.title ?? 'Netflix',
  amount: overrides.amount ?? 649,
  dueDay: overrides.dueDay ?? 5,
  frequency: overrides.frequency ?? 'MONTHLY',
  categoryName: overrides.categoryName ?? 'Entertainment',
  categoryEmoji: overrides.categoryEmoji ?? 'tv',
  note: overrides.note ?? '',
  lastPaidMonth: overrides.lastPaidMonth ?? '',
  createdAt: overrides.createdAt ?? 1700000000000,
  ...overrides,
});

describe('extended financial calculators', () => {
  it('audits recurring subscriptions accurately and skips ONCE/completed reminders', () => {
    const list: Reminder[] = [
      makeReminder({ id: 'm1', title: 'Internet', amount: 1000, frequency: 'MONTHLY' }),
      makeReminder({ id: 'w1', title: 'Milk', amount: 250, frequency: 'WEEKLY' }),
      makeReminder({ id: 'o1', title: 'Passport Fee', amount: 1500, frequency: 'ONCE' }),
      makeReminder({ id: 'c1', title: 'Old Bill', amount: 500, frequency: 'MONTHLY', completed: true }),
    ];

    const res = analyzeSubscriptions(list, new Set(['m1']));
    expect(res.items).toHaveLength(2);
    // Milk weekly = 250 * 52 = 13000; Internet monthly = 1000 * 12 = 12000
    expect(res.topDrain?.id).toBe('w1');
    expect(res.totalAnnual).toBe(25000);
    expect(res.savedAnnual).toBe(12000);
    expect(res.keptAnnual).toBe(13000);
    expect(res.canceledCount).toBe(1);
  });

  it('compares Rent vs Buy net worth trajectories and handles zero price safely', () => {
    const zero = compareRentVsBuy({
      homePrice: 0,
      downPaymentPct: 20,
      loanRatePct: 8.5,
      loanTenureYears: 20,
      monthlyMaintenance: 0,
      appreciationPct: 6,
      monthlyRent: 20000,
      rentIncreasePct: 5,
      sipReturnPct: 12,
      horizonYears: 10,
    });
    expect(zero.monthlyEmi).toBe(0);
    expect(zero.breakevenYear).toBeNull();

    const normal = compareRentVsBuy({
      homePrice: 6000000,
      downPaymentPct: 20,
      loanRatePct: 8.75,
      loanTenureYears: 20,
      monthlyMaintenance: 4000,
      appreciationPct: 6,
      monthlyRent: 22000,
      rentIncreasePct: 6,
      sipReturnPct: 12,
      horizonYears: 15,
    });
    expect(normal.points).toHaveLength(15);
    expect(normal.downPayment).toBe(1200000);
    expect(normal.monthlyEmi).toBeGreaterThan(40000);
    expect(normal.buyNetWorth).toBeGreaterThan(0);
    expect(normal.rentNetWorth).toBeGreaterThan(0);
  });

  it('breaks down CTC to monthly in-hand salary accurately under FY 2025-26 new regime', () => {
    const under12L = calculateCtcBreakdown({
      annualCtc: 1200000,
      basicPct: 40,
      pfMode: 'capped',
      includeGratuity: false,
      annualBonus: 0,
      professionalTaxMonthly: 200,
      regime: 'new',
    });
    expect(under12L.employerPfAnnual).toBe(21600);
    expect(under12L.annualIncomeTax).toBe(0);
    expect(under12L.annualInHand).toBe(1200000 - 21600 - 21600 - 2400);
    expect(under12L.monthlyInHand).toBeCloseTo(under12L.annualInHand / 12, 0);

    const higherCtc = calculateCtcBreakdown({
      annualCtc: 2400000,
      basicPct: 40,
      pfMode: 'full12',
      includeGratuity: true,
      annualBonus: 200000,
      professionalTaxMonthly: 200,
      regime: 'new',
    });
    expect(higherCtc.gratuityAnnual).toBeGreaterThan(0);
    expect(higherCtc.annualIncomeTax).toBeGreaterThan(0);
    expect(higherCtc.annualInHand).toBeLessThan(higherCtc.annualCtc);
  });

  it('calculates FIRE target corpus and timeline including already-reached state', () => {
    const reached = calculateFirePlan({
      monthlyExpense: 50000,
      currentCorpus: 20000000,
      monthlyInvestment: 20000,
      annualReturnPct: 11,
      inflationPct: 6,
      safeWithdrawalRatePct: 4,
      currentAge: 35,
    });
    expect(reached.todayFireNumber).toBe(15000000);
    expect(reached.yearsToFire).toBe(0);
    expect(reached.fireAge).toBe(35);
    expect(reached.progressPct).toBe(100);

    const building = calculateFirePlan({
      monthlyExpense: 50000,
      currentCorpus: 500000,
      monthlyInvestment: 40000,
      annualReturnPct: 12,
      inflationPct: 6,
      safeWithdrawalRatePct: 4,
      currentAge: 28,
    });
    expect(building.yearsToFire).not.toBeNull();
    expect(building.fireAge).toBeGreaterThan(28);
    expect(building.points.length).toBeGreaterThan(2);
  });

  it('evaluates credit card cashback, fee waiver, and GST-inclusive fee accurately', () => {
    const waived = evaluateCreditCard({
      monthlySpend: 25000,
      rewardRatePct: 2,
      annualFee: 1000,
      annualMilestoneBonus: 1000,
      feeWaiverSpend: 200000,
    });
    expect(waived.feeWaived).toBe(true);
    expect(waived.effectiveFee).toBe(0);
    expect(waived.grossRewards).toBe(7000); // 300k * 2% + 1k
    expect(waived.worthIt).toBe(true);

    const notWorth = evaluateCreditCard({
      monthlySpend: 5000,
      rewardRatePct: 1,
      annualFee: 2500,
      annualMilestoneBonus: 0,
      feeWaiverSpend: 500000,
    });
    expect(notWorth.feeWaived).toBe(false);
    expect(notWorth.effectiveFee).toBe(2950); // 2500 + 18% GST
    expect(notWorth.worthIt).toBe(false);
    expect(notWorth.breakevenMonthlySpend).toBeGreaterThan(20000);
  });
});
