import { WarrantyItem } from '../types/models';

export type WarrantyState = 'active' | 'expiring' | 'expired' | 'none';

export interface WarrantyStatus {
  state: WarrantyState;
  label: string;
  expiryDate: string; // "YYYY-MM-DD" or ""
  daysLeft: number | null;
}

export function addMonthsToDateStr(dateStr: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return '';
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const target = new Date(y, m + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, lastDay));
  const yy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getWarrantyStatus(
  item: Pick<WarrantyItem, 'purchaseDate' | 'warrantyMonths'>,
  now: Date = new Date()
): WarrantyStatus {
  if (!item.warrantyMonths || item.warrantyMonths <= 0 || !item.purchaseDate) {
    return { state: 'none', label: 'No warranty', expiryDate: '', daysLeft: null };
  }
  const expiryDate = addMonthsToDateStr(item.purchaseDate, item.warrantyMonths);
  if (!expiryDate) {
    return { state: 'none', label: 'No warranty', expiryDate: '', daysLeft: null };
  }
  const [ey, em, ed] = expiryDate.split('-').map(Number);
  const expiryMs = new Date(ey, em - 1, ed, 23, 59, 59).getTime();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const daysLeft = Math.floor((expiryMs - todayStart) / 86_400_000);

  if (daysLeft < 0) {
    return {
      state: 'expired',
      label: `Expired ${Math.abs(daysLeft)}d ago`,
      expiryDate,
      daysLeft,
    };
  }
  if (daysLeft <= 30) {
    return {
      state: 'expiring',
      label: daysLeft === 0 ? 'Expires today' : `${daysLeft}d left`,
      expiryDate,
      daysLeft,
    };
  }
  return {
    state: 'active',
    label: daysLeft >= 365 ? `${Math.round(daysLeft / 30)} mo left` : `${daysLeft}d left`,
    expiryDate,
    daysLeft,
  };
}
