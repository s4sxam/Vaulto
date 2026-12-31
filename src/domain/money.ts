/**
 * Centralized monetary calculation engine using integer minor units.
 *
 * Eliminates IEEE-754 floating-point errors (e.g. 0.1 + 0.2 === 0.30000000000000004)
 * and enforces deterministic remainder distribution across split calculations.
 */

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'JPY';

export interface CurrencySpec {
  code: CurrencyCode;
  symbol: string;
  minorUnits: number; // digits after decimal (2 for INR/USD/etc., 0 for JPY)
  locale: string;
}

export const CURRENCY_SPECS: Readonly<Record<CurrencyCode, CurrencySpec>> = {
  INR: { code: 'INR', symbol: '₹', minorUnits: 2, locale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', minorUnits: 2, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', minorUnits: 2, locale: 'de-DE' },
  GBP: { code: 'GBP', symbol: '£', minorUnits: 2, locale: 'en-GB' },
  AED: { code: 'AED', symbol: 'د.إ', minorUnits: 2, locale: 'en-AE' },
  JPY: { code: 'JPY', symbol: '¥', minorUnits: 0, locale: 'ja-JP' },
};

export const DEFAULT_CURRENCY: CurrencyCode = 'INR';

export interface Money {
  readonly minor: number; // safe integer minor units (paise for INR)
  readonly currency: CurrencyCode;
}

export class MoneyValidationError extends Error {
  readonly code:
    | 'INVALID_AMOUNT'
    | 'AMOUNT_TOO_SMALL'
    | 'AMOUNT_TOO_LARGE'
    | 'CURRENCY_MISMATCH'
    | 'INVALID_SPLIT'
    | 'DUPLICATE_PARTICIPANT';

  constructor(code: MoneyValidationError['code'], message: string) {
    super(message);
    this.name = 'MoneyValidationError';
    this.code = code;
  }
}

export function getCurrencyFactor(currency: CurrencyCode = DEFAULT_CURRENCY): number {
  const digits = CURRENCY_SPECS[currency].minorUnits;
  return 10 ** digits;
}

/**
 * Parse a decimal string or finite number into exact rounded integer minor units
 * using HALF_UP decimal rounding (avoiding binary float multiplication artifacts
 * like 1.005 * 100 === 100.49999999999999).
 */
export function toMinorUnits(
  value: number | string,
  currency: CurrencyCode = DEFAULT_CURRENCY
): number {
  const decimals = CURRENCY_SPECS[currency].minorUnits;

  let str: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new MoneyValidationError('INVALID_AMOUNT', 'Amount must be a finite number.');
    }
    // Expand exponential notation if present (e.g. 1e-7 -> 0.0000001)
    str = Number.isInteger(value) ? String(value) : value.toFixed(Math.max(decimals + 6, 8));
  } else if (typeof value === 'string') {
    const trimmed = value.trim().replace(/,/g, '');
    if (!/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
      throw new MoneyValidationError('INVALID_AMOUNT', 'Enter a valid numeric amount.');
    }
    str = trimmed;
  } else {
    throw new MoneyValidationError('INVALID_AMOUNT', 'Amount must be a number or numeric string.');
  }

  const negative = str.startsWith('-');
  const unsigned = str.replace(/^[+-]/, '');
  const [intPart = '0', fracPart = ''] = unsigned.split('.');

  const paddedFrac = fracPart.padEnd(decimals + 1, '0');
  const keptFrac = decimals > 0 ? paddedFrac.slice(0, decimals) : '';
  const roundDigit = Number(paddedFrac[decimals] ?? '0');

  const base = BigInt(intPart + keptFrac);
  const rounded = roundDigit >= 5 ? base + 1n : base;
  const signed = negative ? -rounded : rounded;

  const asNumber = Number(signed);
  if (!Number.isSafeInteger(asNumber)) {
    throw new MoneyValidationError('AMOUNT_TOO_LARGE', 'Amount exceeds safe precision limit.');
  }
  return asNumber === 0 ? 0 : asNumber;
}

export function fromMinorUnits(
  minor: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): number {
  if (!Number.isFinite(minor) || !Number.isInteger(minor)) {
    throw new MoneyValidationError('INVALID_AMOUNT', 'Minor units must be a finite integer.');
  }
  const factor = getCurrencyFactor(currency);
  const result = minor / factor;
  return result === 0 ? 0 : result;
}

export function makeMoney(
  amount: number | string,
  currency: CurrencyCode = DEFAULT_CURRENCY
): Money {
  return { minor: toMinorUnits(amount, currency), currency };
}

export function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new MoneyValidationError(
      'CURRENCY_MISMATCH',
      `Cannot combine amounts in ${a.currency} and ${b.currency}.`
    );
  }
}

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  const minor = a.minor + b.minor;
  if (!Number.isSafeInteger(minor)) {
    throw new MoneyValidationError('AMOUNT_TOO_LARGE', 'Calculated sum exceeds safe precision.');
  }
  return { minor, currency: a.currency };
}

export function subtractMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  const minor = a.minor - b.minor;
  if (!Number.isSafeInteger(minor)) {
    throw new MoneyValidationError('AMOUNT_TOO_LARGE', 'Calculated difference exceeds safe precision.');
  }
  return { minor, currency: a.currency };
}

export function roundAmount(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): number {
  if (!Number.isFinite(amount)) return 0;
  return fromMinorUnits(toMinorUnits(amount, currency), currency);
}

/**
 * Exact sum of decimal amounts in major units using integer minor-unit accumulation.
 */
export function sumAmounts(
  amounts: readonly number[],
  currency: CurrencyCode = DEFAULT_CURRENCY
): number {
  let totalMinor = 0;
  for (const amt of amounts) {
    if (!Number.isFinite(amt)) continue;
    totalMinor += toMinorUnits(amt, currency);
  }
  return fromMinorUnits(totalMinor, currency);
}

export function subtractAmounts(
  a: number,
  b: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): number {
  const ma = Number.isFinite(a) ? toMinorUnits(a, currency) : 0;
  const mb = Number.isFinite(b) ? toMinorUnits(b, currency) : 0;
  return fromMinorUnits(ma - mb, currency);
}

export function addAmounts(
  a: number,
  b: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): number {
  const ma = Number.isFinite(a) ? toMinorUnits(a, currency) : 0;
  const mb = Number.isFinite(b) ? toMinorUnits(b, currency) : 0;
  return fromMinorUnits(ma + mb, currency);
}

export interface AmountBounds {
  min: number;
  max: number;
  label?: string;
  currency?: CurrencyCode;
}

/**
 * Strict validator for outgoing financial writes.
 * Throws MoneyValidationError instead of silently clamping bad values.
 */
export function assertValidAmount(value: unknown, bounds: AmountBounds): number {
  const currency = bounds.currency ?? DEFAULT_CURRENCY;
  const label = bounds.label ?? 'Amount';
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new MoneyValidationError('INVALID_AMOUNT', `${label} must be a valid number.`);
  }
  const num = typeof value === 'number' ? value : Number(String(value).trim().replace(/,/g, ''));
  if (!Number.isFinite(num)) {
    throw new MoneyValidationError('INVALID_AMOUNT', `${label} must be a valid finite number.`);
  }
  const minor = toMinorUnits(num, currency);
  const minMinor = toMinorUnits(bounds.min, currency);
  const maxMinor = toMinorUnits(bounds.max, currency);
  if (minor < minMinor) {
    throw new MoneyValidationError(
      'AMOUNT_TOO_SMALL',
      `${label} must be at least ${formatMoneyExact(bounds.min, currency)}.`
    );
  }
  if (minor > maxMinor) {
    throw new MoneyValidationError(
      'AMOUNT_TOO_LARGE',
      `${label} cannot exceed ${formatMoneyExact(bounds.max, currency)}.`
    );
  }
  return fromMinorUnits(minor, currency);
}

/**
 * Split a total equally across `count` participants with deterministic
 * remainder distribution (earliest participants receive +1 minor unit).
 * Guarantee: sumAmounts(result) === roundAmount(total).
 */
export function splitAmountEqual(
  total: number,
  count: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): number[] {
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new MoneyValidationError('INVALID_SPLIT', 'Participant count must be between 1 and 100.');
  }
  const totalMinor = toMinorUnits(total, currency);
  if (totalMinor <= 0) {
    throw new MoneyValidationError('AMOUNT_TOO_SMALL', 'Split total must be greater than zero.');
  }
  const base = Math.floor(totalMinor / count);
  const remainder = totalMinor - base * count;
  return Array.from({ length: count }, (_, idx) =>
    fromMinorUnits(base + (idx < remainder ? 1 : 0), currency)
  );
}

/**
 * Split a total by percentage weights using the largest-remainder (Hamilton) method.
 * Guarantee: sumAmounts(result) === roundAmount(total) whenever weights sum to 100.
 */
export function splitAmountByPercent(
  total: number,
  percents: readonly number[],
  currency: CurrencyCode = DEFAULT_CURRENCY
): number[] {
  if (percents.length < 1 || percents.length > 100) {
    throw new MoneyValidationError('INVALID_SPLIT', 'Provide between 1 and 100 percentages.');
  }
  const totalMinor = toMinorUnits(total, currency);
  if (totalMinor <= 0) {
    throw new MoneyValidationError('AMOUNT_TOO_SMALL', 'Split total must be greater than zero.');
  }
  let pctSumScaled = 0;
  for (const p of percents) {
    if (!Number.isFinite(p) || p < 0) {
      throw new MoneyValidationError('INVALID_SPLIT', 'Percentages must be non-negative numbers.');
    }
    pctSumScaled += Math.round(p * 10000);
  }
  if (Math.abs(pctSumScaled - 1_000_000) > 100) {
    throw new MoneyValidationError('INVALID_SPLIT', 'Percentages must add up to 100%.');
  }

  const raw = percents.map((p, idx) => {
    const exact = (totalMinor * Math.round(p * 10000)) / 1_000_000;
    const floor = Math.floor(exact);
    return { idx, floor, rem: exact - floor };
  });
  let leftover = totalMinor - raw.reduce((s, r) => s + r.floor, 0);
  const ranked = [...raw].sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : a.idx - b.idx));
  for (let i = 0; i < ranked.length && leftover > 0; i++) {
    ranked[i].floor += 1;
    leftover -= 1;
  }
  return raw.map((r) => fromMinorUnits(r.floor, currency));
}

export interface ValidatableParticipant {
  name: string;
  share: number;
  settled: boolean;
}

/**
 * Enforce unique participant names, valid non-negative shares, bounded count (1..20),
 * and exact minor-unit reconciliation against `totalAmount`.
 */
export function validateAndReconcileSplit(
  totalAmount: number,
  participants: readonly ValidatableParticipant[],
  currency: CurrencyCode = DEFAULT_CURRENCY
): ValidatableParticipant[] {
  if (!Array.isArray(participants) || participants.length < 1 || participants.length > 20) {
    throw new MoneyValidationError('INVALID_SPLIT', 'Split must have between 1 and 20 participants.');
  }
  const totalMinor = toMinorUnits(totalAmount, currency);
  if (totalMinor <= 0) {
    throw new MoneyValidationError('AMOUNT_TOO_SMALL', 'Split total must be greater than zero.');
  }

  const seenNames = new Set<string>();
  const normalized: ValidatableParticipant[] = [];
  let sumMinor = 0;

  for (const p of participants) {
    const name = p.name.trim().slice(0, 30);
    if (!name) {
      throw new MoneyValidationError('INVALID_SPLIT', 'Every participant must have a name.');
    }
    const key = name.toLowerCase();
    if (seenNames.has(key)) {
      throw new MoneyValidationError(
        'DUPLICATE_PARTICIPANT',
        `Duplicate participant "${name}" in split bill.`
      );
    }
    seenNames.add(key);

    if (!Number.isFinite(p.share) || p.share < 0) {
      throw new MoneyValidationError('INVALID_AMOUNT', `Invalid share for "${name}".`);
    }
    const shareMinor = toMinorUnits(p.share, currency);
    if (shareMinor > toMinorUnits(10_000_000, currency)) {
      throw new MoneyValidationError('AMOUNT_TOO_LARGE', `Share for "${name}" exceeds maximum.`);
    }
    sumMinor += shareMinor;
    normalized.push({
      name,
      share: fromMinorUnits(shareMinor, currency),
      settled: Boolean(p.settled),
    });
  }

  if (sumMinor !== totalMinor) {
    throw new MoneyValidationError(
      'INVALID_SPLIT',
      `Shares total ${formatMoneyExact(fromMinorUnits(sumMinor, currency), currency)} but bill total is ${formatMoneyExact(fromMinorUnits(totalMinor, currency), currency)}.`
    );
  }

  return normalized;
}

export function formatMoneyExact(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): string {
  const spec = CURRENCY_SPECS[currency];
  const safe = Number.isFinite(amount) ? roundAmount(amount, currency) : 0;
  const hasFraction = spec.minorUnits > 0 && Math.abs(toMinorUnits(safe, currency)) % getCurrencyFactor(currency) !== 0;
  const formatter = new Intl.NumberFormat(spec.locale, {
    minimumFractionDigits: hasFraction ? spec.minorUnits : 0,
    maximumFractionDigits: spec.minorUnits,
  });
  return `${spec.symbol}${formatter.format(safe)}`;
}
