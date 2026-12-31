import { formatCalendarDate } from '../domain/dates';
import { sumAmounts } from '../domain/money';
import { Expense, SpaceType } from '../types/models';
import { formatMonthYear, formatRupees } from './formatters';

export function escapeCsv(value: string | number): string {
  const str = String(value);
  // Neutralize formula injection in spreadsheet apps (including leading whitespace variants)
  const trimmedStart = str.replace(/^[ \t\u00A0]+/, '');
  const isFormulaTrigger =
    /^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedStart);
  const safe = isFormulaTrigger ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadExpensesCsv(params: {
  expenses: Expense[];
  spaceType: SpaceType;
  spaceLabel: string;
  month: number;
  year: number;
  timeZone?: string;
}): void {
  const { expenses, spaceType, spaceLabel, month, year, timeZone } = params;
  const headers = ['Date', 'Category', 'Note', 'Method', 'Amount (INR)', 'Space'];
  if (spaceType === SpaceType.FAMILY) {
    headers.splice(4, 0, 'Member');
  }

  const rows = expenses.map((exp) => {
    const dateStr = formatCalendarDate(exp.date, timeZone);
    const cols: (string | number)[] = [
      dateStr,
      exp.categoryName,
      exp.note || '',
      exp.paymentMethod || 'UPI',
      exp.amount,
      exp.spaceType,
    ];
    if (spaceType === SpaceType.FAMILY) {
      cols.splice(4, 0, exp.userName);
    }
    return cols.map(escapeCsv).join(',');
  });

  const csv = [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeSpace = spaceLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `vaulto-${safeSpace}-${year}-${String(month).padStart(2, '0')}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildMonthlyReportText(params: {
  expenses: Expense[];
  spaceLabel: string;
  month: number;
  year: number;
  budget: number;
  spent: number;
}): string {
  const { expenses, spaceLabel, month, year, budget, spent } = params;
  const monthLabel = formatMonthYear(month, year);
  const remaining = budget - spent;

  const byCategory = new Map<string, number[]>();
  for (const exp of expenses) {
    const list = byCategory.get(exp.categoryName) ?? [];
    list.push(exp.amount);
    byCategory.set(exp.categoryName, list);
  }
  const topCats = Array.from(byCategory.entries())
    .map(([name, amts]): [string, number] => [name, sumAmounts(amts)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const lines: string[] = [
    `Vaulto Report — ${spaceLabel} (${monthLabel})`,
    `Transactions: ${expenses.length}`,
    `Total Spent: ${formatRupees(spent)}`,
  ];

  if (budget > 0) {
    lines.push(`Monthly Limit: ${formatRupees(budget)}`);
    lines.push(
      remaining >= 0
        ? `Remaining: ${formatRupees(remaining)}`
        : `Over Budget By: ${formatRupees(-remaining)}`
    );
  }

  if (topCats.length > 0) {
    lines.push('', 'Top Categories:');
    for (const [name, amt] of topCats) {
      const pct = spent > 0 ? Math.round((amt / spent) * 100) : 0;
      lines.push(`- ${name}: ${formatRupees(amt)} (${pct}%)`);
    }
  }

  return lines.join('\n');
}

export function downloadJsonBackup(data: Record<string, unknown>, label: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStr = formatCalendarDate(new Date());
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const link = document.createElement('a');
  link.href = url;
  link.download = `vaulto-backup-${safeLabel}-${dateStr}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadRangeExpensesCsv(params: {
  expenses: Expense[];
  spaceType: SpaceType;
  spaceLabel: string;
  fromDate: string;
  toDate: string;
  timeZone?: string;
}): void {
  const { expenses, spaceType, spaceLabel, fromDate, toDate, timeZone } = params;
  const headers = ['Date', 'Category', 'Note', 'Method', 'Amount (INR)', 'Space'];
  if (spaceType === SpaceType.FAMILY) {
    headers.splice(4, 0, 'Member');
  }
  const rows = expenses.map((exp) => {
    const dateStr = formatCalendarDate(exp.date, timeZone);
    const cols: (string | number)[] = [
      dateStr,
      exp.categoryName,
      exp.note || '',
      exp.paymentMethod || 'UPI',
      exp.amount,
      exp.spaceType,
    ];
    if (spaceType === SpaceType.FAMILY) {
      cols.splice(4, 0, exp.userName);
    }
    return cols.map(escapeCsv).join(',');
  });
  const csv = [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeSpace = spaceLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const link = document.createElement('a');
  link.href = url;
  link.download = `vaulto-${safeSpace}-${fromDate}-to-${toDate}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
