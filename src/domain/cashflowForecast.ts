import { roundAmount, subtractAmounts, sumAmounts } from './money';
import { Reminder } from '../types/models';
import { getDaysInMonth } from '../utils/formatters';
import { getReminderStatus } from '../utils/reminderStatus';

export interface CashflowForecast {
  remainingBudget: number;
  upcomingBillsTotal: number;
  upcomingBillCount: number;
  upcomingBillTitles: string[];
  daysRemaining: number;
  trueSpendablePool: number;
  safeToSpendPerDay: number;
  status: 'healthy' | 'tight' | 'shortfall' | 'no_budget';
}

/**
 * Computes the user's real "Safe to Spend Today" by subtracting unpaid bills
 * and subscriptions due between today and the end of the selected month.
 */
export function computeCashflowForecast(input: {
  effectiveBudget: number;
  remainingBudget: number;
  reminders: readonly Reminder[];
  month: number;
  year: number;
  now?: Date;
}): CashflowForecast {
  const {
    effectiveBudget,
    remainingBudget,
    reminders,
    month,
    year,
    now = new Date(),
  } = input;

  if (effectiveBudget <= 0) {
    return {
      remainingBudget,
      upcomingBillsTotal: 0,
      upcomingBillCount: 0,
      upcomingBillTitles: [],
      daysRemaining: 0,
      trueSpendablePool: remainingBudget,
      safeToSpendPerDay: 0,
      status: 'no_budget',
    };
  }

  const daysInMonth = getDaysInMonth(month, year);
  const currentMonth = month === now.getMonth() + 1 && year === now.getFullYear();
  const daysRemaining = currentMonth
    ? Math.max(daysInMonth - now.getDate() + 1, 1)
    : daysInMonth;

  const upcomingBills: Reminder[] = [];
  for (const r of reminders) {
    const status = getReminderStatus(r, now);
    if (status.isPaid) continue;
    // Count bills due from overdue through end of this month
    if (currentMonth) {
      if (status.daysDiff <= daysInMonth - now.getDate()) {
        upcomingBills.push(r);
      }
    } else if (r.frequency !== 'ONCE') {
      upcomingBills.push(r);
    }
  }

  const upcomingBillsTotal = sumAmounts(upcomingBills.map((r) => r.amount));
  const trueSpendablePool = subtractAmounts(remainingBudget, upcomingBillsTotal);
  const safeToSpendPerDay =
    trueSpendablePool > 0 ? roundAmount(trueSpendablePool / daysRemaining) : 0;

  let status: CashflowForecast['status'] = 'healthy';
  if (trueSpendablePool < 0) status = 'shortfall';
  else if (safeToSpendPerDay < (effectiveBudget / daysInMonth) * 0.45) status = 'tight';

  return {
    remainingBudget,
    upcomingBillsTotal,
    upcomingBillCount: upcomingBills.length,
    upcomingBillTitles: upcomingBills.slice(0, 3).map((r) => r.title),
    daysRemaining,
    trueSpendablePool,
    safeToSpendPerDay,
    status,
  };
}
