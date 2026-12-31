import {
  getDaysInMonth as getDaysInMonthDomain,
  isSameMonth,
} from '../domain/dates';
import { formatMoneyExact } from '../domain/money';

export function formatRupees(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatter = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  });
  return `₹${formatter.format(Math.round(safe))}`;
}

export function formatRupeesExact(amount: number): string {
  return formatMoneyExact(amount, 'INR');
}

export function formatDate(ts: number): string {
  const safeTs = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
  const date = new Date(safeTs);
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' });
  const time = date.toLocaleString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${day} ${month}, ${time}`;
}

export function formatMonthYear(month: number, year: number): string {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

export function getDaysInMonth(month: number, year: number): number {
  return getDaysInMonthDomain(month, year);
}

export function isCurrentRealMonth(month: number, year: number, timeZone?: string): boolean {
  return isSameMonth(month, year, new Date(), timeZone);
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('Secure random ID generator is unavailable in this environment.');
}

export function sanitizeNumericInput(
  raw: string,
  options: { allowDecimal?: boolean; maxDecimals?: number; maxDigits?: number } = {}
): string {
  const { allowDecimal = false, maxDecimals = 2, maxDigits = 10 } = options;
  if (!allowDecimal) {
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    return maxDigits > 0 ? digits.slice(0, maxDigits) : digits;
  }
  const cleaned = raw.replace(/[^\d.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    const intPart = cleaned.slice(0, dotIdx).replace(/^0+(?=\d)/, '');
    const decPart = cleaned
      .slice(dotIdx + 1)
      .replace(/\./g, '')
      .slice(0, maxDecimals);
    const boundedInt = maxDigits > 0 ? intPart.slice(0, maxDigits) : intPart;
    return `${boundedInt}.${decPart}`;
  }
  const intOnly = cleaned.replace(/^0+(?=\d)/, '');
  return maxDigits > 0 ? intOnly.slice(0, maxDigits) : intOnly;
}

