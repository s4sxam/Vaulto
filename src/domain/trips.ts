import { TripBudget } from '../types/models';
import { subtractAmounts, sumAmounts } from './money';

export const MAX_TRIP_ITEMS = 50;

export interface TripSummary {
  spent: number;
  remaining: number;
  pctUsed: number;
  itemCount: number;
  daysTotal: number;
  dailyBurn: number;
  isOverBudget: boolean;
}

export function computeTripSummary(
  trip: Pick<TripBudget, 'budget' | 'startDate' | 'endDate' | 'items'>
): TripSummary {
  const spent = sumAmounts(trip.items.map((item) => item.amount));
  const remaining = subtractAmounts(trip.budget, spent);
  const pctUsed = trip.budget > 0 ? Math.min((spent / trip.budget) * 100, 100) : 0;

  let daysTotal = 1;
  if (trip.startDate && trip.endDate) {
    const start = Date.parse(trip.startDate);
    const end = Date.parse(trip.endDate);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      daysTotal = Math.max(1, Math.round((end - start) / 86_400_000) + 1);
    }
  } else if (trip.items.length > 1) {
    const times = trip.items.map((i) => i.date);
    const span = Math.max(...times) - Math.min(...times);
    daysTotal = Math.max(1, Math.round(span / 86_400_000) + 1);
  }

  return {
    spent,
    remaining,
    pctUsed,
    itemCount: trip.items.length,
    daysTotal,
    dailyBurn: spent > 0 ? Math.round((spent / daysTotal) * 100) / 100 : 0,
    isOverBudget: remaining < 0,
  };
}
