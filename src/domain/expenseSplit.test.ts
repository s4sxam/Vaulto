import { describe, expect, it } from 'vitest';
import { computePersonSplits } from './expenseSplit';

describe('expenseSplit domain', () => {
  it('balances equal splits to exact paisa', () => {
    const res = computePersonSplits(
      100,
      [
        { id: '1', name: 'You', value: '', isSelf: true },
        { id: '2', name: 'Priya', value: '' },
        { id: '3', name: 'Aarav', value: '' },
      ],
      'EQUAL'
    );
    expect(res.valid).toBe(true);
    expect(res.splits.map((s) => s.share)).toEqual([33.34, 33.33, 33.33]);
    expect(res.myShare).toBe(33.34);
  });

  it('validates exact amount splits', () => {
    const bad = computePersonSplits(
      500,
      [
        { id: '1', name: 'You', value: '200', isSelf: true },
        { id: '2', name: 'Priya', value: '250' },
      ],
      'EXACT'
    );
    expect(bad.valid).toBe(false);
    expect(bad.error).toContain('50.00 left');

    const ok = computePersonSplits(
      500,
      [
        { id: '1', name: 'You', value: '200', isSelf: true },
        { id: '2', name: 'Priya', value: '300' },
      ],
      'EXACT'
    );
    expect(ok.valid).toBe(true);
    expect(ok.myShare).toBe(200);
  });

  it('computes percentage splits accurately', () => {
    const res = computePersonSplits(
      1000,
      [
        { id: '1', name: 'You', value: '60', isSelf: true },
        { id: '2', name: 'Priya', value: '40' },
      ],
      'PERCENT'
    );
    expect(res.valid).toBe(true);
    expect(res.splits.map((s) => s.share)).toEqual([600, 400]);
  });
});
