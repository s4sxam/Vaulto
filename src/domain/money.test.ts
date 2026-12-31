import { describe, expect, it } from 'vitest';
import {
  addAmounts,
  addMoney,
  assertValidAmount,
  fromMinorUnits,
  makeMoney,
  MoneyValidationError,
  roundAmount,
  splitAmountByPercent,
  splitAmountEqual,
  subtractAmounts,
  subtractMoney,
  sumAmounts,
  toMinorUnits,
  validateAndReconcileSplit,
} from './money';

describe('money engine', () => {
  it('adds ₹0.10 + ₹0.20 to exactly ₹0.30 without float drift', () => {
    expect(addAmounts(0.1, 0.2)).toBe(0.3);
    expect(sumAmounts([0.1, 0.2])).toBe(0.3);
    const total = addMoney(makeMoney('0.10'), makeMoney('0.20'));
    expect(total.minor).toBe(30);
    expect(fromMinorUnits(total.minor, total.currency)).toBe(0.3);
  });

  it('handles HALF_UP decimal rounding for binary edge case 1.005', () => {
    expect(toMinorUnits(1.005)).toBe(101);
    expect(roundAmount(1.005)).toBe(1.01);
    expect(toMinorUnits('1,234.565')).toBe(123457);
  });

  it('supports zero-decimal currencies like JPY and rejects currency mixing', () => {
    expect(toMinorUnits(100, 'JPY')).toBe(100);
    expect(addMoney(makeMoney(50, 'JPY'), makeMoney(25, 'JPY')).minor).toBe(75);
    expect(() => addMoney(makeMoney(10, 'INR'), makeMoney(10, 'USD'))).toThrow(
      MoneyValidationError
    );
    expect(() => subtractMoney(makeMoney(10, 'EUR'), makeMoney(5, 'GBP'))).toThrow(
      /Cannot combine amounts/i
    );
  });

  it('splits ₹100 equally among 3 participants reconciling exactly to ₹100', () => {
    const shares = splitAmountEqual(100, 3);
    expect(shares).toEqual([33.34, 33.33, 33.33]);
    expect(sumAmounts(shares)).toBe(100);
  });

  it('splits ₹1000 by percentages using largest-remainder method', () => {
    const shares = splitAmountByPercent(100, [33.33, 33.33, 33.34]);
    expect(sumAmounts(shares)).toBe(100);
    const uneven = splitAmountByPercent(10, [33.33, 33.33, 33.34]);
    expect(sumAmounts(uneven)).toBe(10);
  });

  it('subtracts accurately without negative zero or drift', () => {
    expect(subtractAmounts(100.3, 100.1)).toBe(0.2);
    expect(Object.is(subtractAmounts(10, 10), 0)).toBe(true);
  });

  it('rejects NaN, Infinity, zero, negative, and out-of-bounds values', () => {
    expect(() => assertValidAmount(Number.NaN, { min: 0.01, max: 1000 })).toThrow(
      MoneyValidationError
    );
    expect(() => assertValidAmount(Number.POSITIVE_INFINITY, { min: 0.01, max: 1000 })).toThrow(
      MoneyValidationError
    );
    expect(() => assertValidAmount(-5, { min: 0.01, max: 1000 })).toThrow(
      MoneyValidationError
    );
    expect(() => assertValidAmount(0, { min: 0.01, max: 1000 })).toThrow(
      MoneyValidationError
    );
    expect(() => assertValidAmount(1000.01, { min: 0.01, max: 1000 })).toThrow(
      MoneyValidationError
    );
    expect(assertValidAmount('499.95', { min: 0.01, max: 1000 })).toBe(499.95);
  });

  it('validates split reconciliation and rejects duplicate participant names', () => {
    const ok = validateAndReconcileSplit(100, [
      { name: 'Asha', share: 33.34, settled: true },
      { name: 'Ravi', share: 33.33, settled: false },
      { name: 'Dev', share: 33.33, settled: false },
    ]);
    expect(ok).toHaveLength(3);

    expect(() =>
      validateAndReconcileSplit(100, [
        { name: 'Asha', share: 50, settled: true },
        { name: 'asha', share: 50, settled: false },
      ])
    ).toThrow(/Duplicate participant/i);

    expect(() =>
      validateAndReconcileSplit(100, [
        { name: 'Asha', share: 50, settled: true },
        { name: 'Ravi', share: 49.5, settled: false },
      ])
    ).toThrow(/Shares total/i);
  });
});
