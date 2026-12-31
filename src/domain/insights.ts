import { addAmounts, roundAmount, sumAmounts } from './money';
import { Expense } from '../types/models';
import { getDaysInMonth, isCurrentRealMonth } from '../utils/formatters';

export interface MonthlyWrappedSummary {
  totalSpent: number;
  totalIncome: number;
  budget: number;
  transactionCount: number;
  avgDailySpend: number;
  savingsRatePct: number | null; // vs income when income > 0, else null
  budgetSavedPct: number | null; // vs budget when budget > 0, else null
  topCategory: { name: string; amount: number; sharePct: number } | null;
  biggestDay: { day: number; amount: number; count: number } | null;
  topPaymentMethod: { method: string; amount: number; sharePct: number } | null;
  noSpendDays: number;
  underAllowanceDays: number;
  bestStreak: number;
  currentStreak: number;
}

export interface StreakSummary {
  dailyAllowance: number; // 0 if no budget set (tracks ₹0 no-spend days)
  mode: 'allowance' | 'zero_spend';
  currentStreak: number;
  bestStreak: number;
  greenDays: number;
  elapsedDays: number;
  nextMilestone: 7 | 14 | 30;
  milestonePct: number;
}

export interface HeatmapDayCell {
  day: number;
  dateStr: string; // YYYY-MM-DD
  amount: number;
  count: number;
  level: 0 | 1 | 2 | 3 | 4; // 0=none, 1=light, 2=moderate, 3=high, 4=over/spike
  isOverAllowance: boolean;
}

export interface CalendarHeatmapData {
  month: number;
  year: number;
  firstWeekdayMon: number; // 0=Mon .. 6=Sun
  daysInMonth: number;
  dailyAllowance: number;
  maxDaySpend: number;
  cells: HeatmapDayCell[];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildDailyTotals(expenses: Expense[], month: number, year: number) {
  const totals = new Map<number, { amount: number; count: number }>();
  for (const e of expenses) {
    const d = new Date(e.date);
    if (d.getMonth() + 1 !== month || d.getFullYear() !== year) continue;
    const day = d.getDate();
    const prev = totals.get(day);
    totals.set(day, {
      amount: addAmounts(prev?.amount ?? 0, e.amount),
      count: (prev?.count ?? 0) + 1,
    });
  }
  return totals;
}

export function computeSpendStreak(input: {
  expenses: Expense[];
  budget: number;
  month: number;
  year: number;
  now?: Date;
}): StreakSummary {
  const { expenses, budget, month, year, now = new Date() } = input;
  const daysInMonth = getDaysInMonth(month, year);
  const elapsedDays = isCurrentRealMonth(month, year)
    ? Math.min(now.getDate(), daysInMonth)
    : daysInMonth;

  const dailyAllowance = budget > 0 ? roundAmount(budget / daysInMonth) : 0;
  const mode: 'allowance' | 'zero_spend' = budget > 0 ? 'allowance' : 'zero_spend';
  const dailyTotals = buildDailyTotals(expenses, month, year);

  let greenDays = 0;
  let bestStreak = 0;
  let running = 0;

  for (let day = 1; day <= elapsedDays; day++) {
    const spent = dailyTotals.get(day)?.amount ?? 0;
    const isGreen = mode === 'allowance' ? spent <= dailyAllowance : spent === 0;
    if (isGreen) {
      greenDays++;
      running++;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  for (let day = elapsedDays; day >= 1; day--) {
    const spent = dailyTotals.get(day)?.amount ?? 0;
    const isGreen = mode === 'allowance' ? spent <= dailyAllowance : spent === 0;
    if (isGreen) currentStreak++;
    else break;
  }

  const nextMilestone: 7 | 14 | 30 =
    currentStreak >= 14 ? 30 : currentStreak >= 7 ? 14 : 7;
  const milestonePct = Math.min(Math.round((currentStreak / nextMilestone) * 100), 100);

  return {
    dailyAllowance,
    mode,
    currentStreak,
    bestStreak,
    greenDays,
    elapsedDays,
    nextMilestone,
    milestonePct,
  };
}

export function computeMonthlyWrapped(input: {
  expenses: Expense[];
  budget: number;
  totalIncome: number;
  month: number;
  year: number;
  now?: Date;
}): MonthlyWrappedSummary {
  const { expenses, budget, totalIncome, month, year, now = new Date() } = input;
  const totalSpent = sumAmounts(expenses.map((e) => e.amount));
  const daysInMonth = getDaysInMonth(month, year);
  const elapsedDays = isCurrentRealMonth(month, year)
    ? Math.max(now.getDate(), 1)
    : daysInMonth;

  const avgDailySpend = roundAmount(totalSpent / elapsedDays);
  const savingsRatePct =
    totalIncome > 0
      ? Math.round(((totalIncome - totalSpent) / totalIncome) * 100)
      : null;
  const budgetSavedPct =
    budget > 0 ? Math.round(((budget - totalSpent) / budget) * 100) : null;

  const catMap = new Map<string, number>();
  const methodMap = new Map<string, number>();
  for (const e of expenses) {
    catMap.set(e.categoryName, addAmounts(catMap.get(e.categoryName) ?? 0, e.amount));
    const method = e.paymentMethod || 'UPI';
    methodMap.set(method, addAmounts(methodMap.get(method) ?? 0, e.amount));
  }

  let topCategory: MonthlyWrappedSummary['topCategory'] = null;
  for (const [name, amount] of catMap.entries()) {
    if (!topCategory || amount > topCategory.amount) {
      topCategory = {
        name,
        amount,
        sharePct: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0,
      };
    }
  }

  let topPaymentMethod: MonthlyWrappedSummary['topPaymentMethod'] = null;
  for (const [method, amount] of methodMap.entries()) {
    if (!topPaymentMethod || amount > topPaymentMethod.amount) {
      topPaymentMethod = {
        method,
        amount,
        sharePct: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0,
      };
    }
  }

  const dailyTotals = buildDailyTotals(expenses, month, year);
  let biggestDay: MonthlyWrappedSummary['biggestDay'] = null;
  let noSpendDays = 0;
  for (let day = 1; day <= elapsedDays; day++) {
    const entry = dailyTotals.get(day);
    if (!entry || entry.amount === 0) {
      noSpendDays++;
      continue;
    }
    if (!biggestDay || entry.amount > biggestDay.amount) {
      biggestDay = { day, amount: entry.amount, count: entry.count };
    }
  }

  const streak = computeSpendStreak({ expenses, budget, month, year, now });

  return {
    totalSpent,
    totalIncome,
    budget,
    transactionCount: expenses.length,
    avgDailySpend,
    savingsRatePct,
    budgetSavedPct,
    topCategory,
    biggestDay,
    topPaymentMethod,
    noSpendDays,
    underAllowanceDays: streak.greenDays,
    bestStreak: streak.bestStreak,
    currentStreak: streak.currentStreak,
  };
}

export function computeCalendarHeatmap(input: {
  expenses: Expense[];
  budget: number;
  month: number;
  year: number;
}): CalendarHeatmapData {
  const { expenses, budget, month, year } = input;
  const daysInMonth = getDaysInMonth(month, year);
  const firstJsDay = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const firstWeekdayMon = (firstJsDay + 6) % 7; // 0=Mon..6=Sun
  const dailyAllowance = budget > 0 ? roundAmount(budget / daysInMonth) : 0;
  const dailyTotals = buildDailyTotals(expenses, month, year);

  let maxDaySpend = 0;
  for (const entry of dailyTotals.values()) {
    if (entry.amount > maxDaySpend) maxDaySpend = entry.amount;
  }

  const cells: HeatmapDayCell[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const entry = dailyTotals.get(day);
    const amount = entry?.amount ?? 0;
    const count = entry?.count ?? 0;
    const isOverAllowance = dailyAllowance > 0 && amount > dailyAllowance;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (amount > 0) {
      if (dailyAllowance > 0) {
        const ratio = amount / dailyAllowance;
        if (ratio <= 0.45) level = 1;
        else if (ratio <= 0.85) level = 2;
        else if (ratio <= 1.2) level = 3;
        else level = 4;
      } else if (maxDaySpend > 0) {
        const ratio = amount / maxDaySpend;
        if (ratio <= 0.25) level = 1;
        else if (ratio <= 0.55) level = 2;
        else if (ratio <= 0.8) level = 3;
        else level = 4;
      }
    }

    cells.push({
      day,
      dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
      amount,
      count,
      level,
      isOverAllowance,
    });
  }

  return {
    month,
    year,
    firstWeekdayMon,
    daysInMonth,
    dailyAllowance,
    maxDaySpend,
    cells,
  };
}

export function buildWrappedShareText(
  wrapped: MonthlyWrappedSummary,
  heading: string,
  formatAmount: (n: number) => string
): string {
  const lines = [
    `Vaulto Monthly Wrapped — ${heading}`,
    `Spent: ${formatAmount(wrapped.totalSpent)} across ${wrapped.transactionCount} entries`,
    `Avg / day: ${formatAmount(wrapped.avgDailySpend)}`,
  ];
  if (wrapped.topCategory) {
    lines.push(
      `Top category: ${wrapped.topCategory.name} (${formatAmount(wrapped.topCategory.amount)}, ${wrapped.topCategory.sharePct}%)`
    );
  }
  if (wrapped.biggestDay) {
    lines.push(
      `Biggest day: Day ${wrapped.biggestDay.day} (${formatAmount(wrapped.biggestDay.amount)})`
    );
  }
  if (wrapped.savingsRatePct !== null) {
    lines.push(`Savings rate: ${wrapped.savingsRatePct}%`);
  }
  lines.push(`No-spend days: ${wrapped.noSpendDays} · Best streak: ${wrapped.bestStreak}d`);
  return lines.join('\n');
}
