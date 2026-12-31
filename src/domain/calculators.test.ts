import { describe, expect, it } from 'vitest';
import {
  calculateFdRd,
  calculateIndianTaxFY2526,
  calculateLoanPrepayment,
  calculateSipOrLumpSum,
  simulateMultiDebt,
} from './calculators';

describe('financial calculators', () => {
  it('computes SIP and lump sum growth accurately with zero-rate guard', () => {
    const zeroRate = calculateSipOrLumpSum('sip', 1000, 0, 2);
    expect(zeroRate.invested).toBe(24000);
    expect(zeroRate.total).toBe(24000);

    const lump = calculateSipOrLumpSum('lumpsum', 100000, 10, 2);
    expect(lump.invested).toBe(100000);
    expect(lump.total).toBe(121000);
  });

  it('computes FD and RD maturity values', () => {
    const fd = calculateFdRd('fd', 100000, 8, 12, 1);
    expect(fd.maturity).toBe(108000);
    expect(fd.interest).toBe(8000);

    const rd = calculateFdRd('rd', 5000, 7, 12, 4);
    expect(rd.invested).toBe(60000);
    expect(rd.maturity).toBeGreaterThan(62000);
  });

  it('applies FY 2025-26 Section 87A rebate and marginal relief above ₹12L taxable', () => {
    const zeroTax = calculateIndianTaxFY2526({
      annualIncome: 1275000,
      sec80C: 0,
      sec80D: 0,
      nps: 0,
      hraOrLoan: 0,
    });
    expect(zeroTax.newTaxable).toBe(1200000);
    expect(zeroTax.newTax).toBe(0);

    const relief = calculateIndianTaxFY2526({
      annualIncome: 1285000,
      sec80C: 0,
      sec80D: 0,
      nps: 0,
      hraOrLoan: 0,
    });
    // Excess over ₹12L is ₹10,000; tax before cess is capped at ₹10,000 -> ₹10,400 with 4% cess
    expect(relief.marginalReliefApplied).toBe(true);
    expect(relief.newTax).toBe(10400);
  });

  it('flags unpayable multi-debt schedules when payments do not cover interest', () => {
    const res = simulateMultiDebt(
      [{ id: 'd1', name: 'Card', balance: 100000, apr: 36, minPayment: 1000 }],
      0,
      'avalanche'
    );
    expect(res.unpayable).toBe(true);

    const payable = simulateMultiDebt(
      [
        { id: 'd1', name: 'Card', balance: 20000, apr: 36, minPayment: 2000 },
        { id: 'd2', name: 'Loan', balance: 50000, apr: 12, minPayment: 2000 },
      ],
      3000,
      'avalanche'
    );
    expect(payable.unpayable).toBe(false);
    expect(payable.months).toBeGreaterThan(0);
    expect(payable.order[0]).toBe('Card');
  });

  it('shows interest savings when prepaying a loan (monthly, annual extra EMI, lump sum)', () => {
    const monthly = calculateLoanPrepayment(1000000, 9.5, 10, 5000);
    expect(monthly.interestSaved).toBeGreaterThan(0);
    expect(monthly.monthsSaved).toBeGreaterThan(0);

    const withAnnualExtra = calculateLoanPrepayment(1000000, 9.5, 10, 0, {
      extraAnnualEmiCount: 1,
    });
    expect(withAnnualExtra.interestSaved).toBeGreaterThan(0);
    expect(withAnnualExtra.monthsSaved).toBeGreaterThan(0);

    const withLumpSum = calculateLoanPrepayment(1000000, 9.5, 10, 0, {
      oneTimeLumpSum: 200000,
    });
    expect(withLumpSum.interestSaved).toBeGreaterThan(withAnnualExtra.interestSaved * 0.5);
    expect(withLumpSum.newMonths).toBeLessThan(120);
  });
});
