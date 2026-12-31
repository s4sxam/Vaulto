import { addAmounts, roundAmount, sumAmounts } from './money';
import { Reminder } from '../types/models';
import {
  getReminderMonthlyEquivalent,
  getReminderStatus,
} from '../utils/reminderStatus';

export interface SubscriptionItem {
  reminder: Reminder;
  monthlyCost: number;
  yearlyCost: number;
  daysUntilDue: number;
  dueLabel: string;
  isPaid: boolean;
  needsReview: boolean;
  lastReviewedAt: number | null;
}

export interface SubscriptionOverview {
  items: SubscriptionItem[];
  monthlyTotal: number;
  yearlyTotal: number;
  needsReviewCount: number;
  nextRenewal: SubscriptionItem | null;
}

export const SUBSCRIPTION_REVIEW_STALE_DAYS = 60;

export const SUBSCRIPTION_PRESETS = [
  { title: 'Netflix', amount: '649', dueDay: '5', categoryName: 'Bills', categoryEmoji: 'icon:tv' },
  { title: 'Spotify', amount: '119', dueDay: '12', categoryName: 'Bills', categoryEmoji: 'icon:sparkles' },
  { title: 'Amazon Prime', amount: '299', dueDay: '18', categoryName: 'Shopping', categoryEmoji: 'icon:shopping' },
  { title: 'YouTube Premium', amount: '149', dueDay: '8', categoryName: 'Bills', categoryEmoji: 'icon:tv' },
  { title: 'Google One / iCloud', amount: '130', dueDay: '22', categoryName: 'Bills', categoryEmoji: 'icon:zap' },
  { title: 'Gym Membership', amount: '1200', dueDay: '1', categoryName: 'Health', categoryEmoji: 'icon:health' },
];

const SUBSCRIPTION_KEYWORDS = [
  'netflix',
  'spotify',
  'prime',
  'hotstar',
  'jiohotstar',
  'disney',
  'youtube',
  'icloud',
  'google one',
  'chatgpt',
  'openai',
  'claude',
  'gym',
  'fitness',
  'cult',
  'membership',
  'subscription',
  'sub ',
  'ott',
  'sony liv',
  'zee5',
  'apple',
  'adobe',
  'notion',
  'canva',
  'figma',
  'domain',
  'hosting',
  'cloud',
  'wifi',
  'fiber',
  'broadband',
  'postpaid',
  'plus',
  'pro plan',
  'music',
];

export function isLikelySubscription(reminder: Reminder): boolean {
  if (reminder.frequency === 'ONCE') return false;
  const hay = `${reminder.title} ${reminder.note}`.toLowerCase();
  return SUBSCRIPTION_KEYWORDS.some((kw) => hay.includes(kw));
}

export function computeSubscriptionOverview(
  reminders: Reminder[],
  reviewedMap: Record<string, number>,
  includedOverrides: Record<string, boolean> = {},
  now: Date = new Date()
): SubscriptionOverview {
  const staleMs = SUBSCRIPTION_REVIEW_STALE_DAYS * 86_400_000;
  const nowMs = now.getTime();

  const items: SubscriptionItem[] = [];
  for (const reminder of reminders) {
    if (reminder.frequency === 'ONCE') continue;
    const override = includedOverrides[reminder.id];
    const included = override !== undefined ? override : isLikelySubscription(reminder);
    if (!included) continue;

    const monthlyCost = roundAmount(getReminderMonthlyEquivalent(reminder));
    const yearlyCost = roundAmount(monthlyCost * 12);
    const status = getReminderStatus(reminder, now);
    const lastReviewedAt = reviewedMap[reminder.id] ?? null;
    const baseline = lastReviewedAt ?? reminder.createdAt;
    const needsReview = baseline > 0 && nowMs - baseline >= staleMs;

    items.push({
      reminder,
      monthlyCost,
      yearlyCost,
      daysUntilDue: status.daysDiff,
      dueLabel: status.label,
      isPaid: status.isPaid,
      needsReview,
      lastReviewedAt,
    });
  }

  items.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  const monthlyTotal = sumAmounts(items.map((i) => i.monthlyCost));
  const yearlyTotal = items.reduce((acc, i) => addAmounts(acc, i.yearlyCost), 0);
  const needsReviewCount = items.filter((i) => i.needsReview).length;
  const nextRenewal = items.find((i) => !i.isPaid) ?? items[0] ?? null;

  return {
    items,
    monthlyTotal,
    yearlyTotal,
    needsReviewCount,
    nextRenewal,
  };
}
