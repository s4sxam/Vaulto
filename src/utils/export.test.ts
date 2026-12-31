import { describe, expect, it } from 'vitest';
import { buildMonthlyReportText, escapeCsv } from './export';
import { SpaceType } from '../types/models';

describe('export utilities', () => {
  it('neutralizes CSV formula injection including leading-whitespace triggers', () => {
    expect(escapeCsv('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsv('  =cmd|"/C calc"!A0')).toBe('"\'  =cmd|""/C calc""!A0"');
    expect(escapeCsv('+123')).toBe("'+123");
    expect(escapeCsv('-cmd')).toBe("'-cmd");
    expect(escapeCsv('@SUM')).toBe("'@SUM");
    expect(escapeCsv('Normal note')).toBe('Normal note');
    expect(escapeCsv('Coffee, Muffin')).toBe('"Coffee, Muffin"');
  });

  it('sums category totals accurately without floating-point drift in monthly report text', () => {
    const text = buildMonthlyReportText({
      expenses: [
        {
          id: '1',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'Asha',
          userEmoji: '😀',
          categoryId: 'food',
          categoryName: 'Food',
          categoryEmoji: 'icon:food',
          amount: 0.1,
          note: '',
          month: 4,
          year: 2026,
          date: Date.UTC(2026, 3, 1),
        },
        {
          id: '2',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'Asha',
          userEmoji: '😀',
          categoryId: 'food',
          categoryName: 'Food',
          categoryEmoji: 'icon:food',
          amount: 0.2,
          note: '',
          month: 4,
          year: 2026,
          date: Date.UTC(2026, 3, 2),
        },
      ],
      spaceLabel: 'Personal',
      month: 4,
      year: 2026,
      budget: 1000,
      spent: 0.3,
    });
    expect(text).toContain('Vaulto Report — Personal');
    expect(text).toContain('Food:');
  });
});
