import { describe, expect, it } from 'vitest';
import {
  buildSettlementSummaryText,
  calculateFamilySettlements,
} from './settlements';

describe('calculateFamilySettlements', () => {
  it('computes exact greedy transfers for uneven spending', () => {
    const report = calculateFamilySettlements(
      [
        { uid: 'a', name: 'Aarav' },
        { uid: 'b', name: 'Bhavna' },
        { uid: 'c', name: 'Chirag' },
      ],
      [
        { userId: 'a', userName: 'Aarav', amount: 3000 },
        { userId: 'b', userName: 'Bhavna', amount: 600 },
      ]
    );
    expect(report.totalShared).toBe(3600);
    expect(report.perMemberShare).toBe(1200);
    expect(report.isSettled).toBe(false);
    expect(report.transfers).toEqual([
      { fromUid: 'c', fromName: 'Chirag', toUid: 'a', toName: 'Aarav', amount: 1200 },
      { fromUid: 'b', fromName: 'Bhavna', toUid: 'a', toName: 'Aarav', amount: 600 },
    ]);
  });

  it('handles indivisible paise splits without drifting', () => {
    const report = calculateFamilySettlements(
      [
        { uid: 'a', name: 'A' },
        { uid: 'b', name: 'B' },
        { uid: 'c', name: 'C' },
      ],
      [{ userId: 'a', userName: 'A', amount: 100 }]
    );
    const totalOut = report.transfers.reduce((s, t) => s + Math.round(t.amount * 100), 0);
    const aNet = report.balances.find((b) => b.uid === 'a')?.net ?? 0;
    expect(Math.round(aNet * 100)).toBe(totalOut);
  });

  it('reports settled when spending is equal', () => {
    const report = calculateFamilySettlements(
      [
        { uid: 'a', name: 'A' },
        { uid: 'b', name: 'B' },
      ],
      [
        { userId: 'a', userName: 'A', amount: 500 },
        { userId: 'b', userName: 'B', amount: 500 },
      ]
    );
    expect(report.isSettled).toBe(true);
    expect(report.transfers).toHaveLength(0);
    const text = buildSettlementSummaryText('Home', 'Dec 2026', report, (n) => `₹${n}`);
    expect(text).toContain('All settled up');
  });
});
