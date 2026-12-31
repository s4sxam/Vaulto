import { formatCalendarDate } from './dates';
import { PaymentMethod } from '../types/models';

export interface ParsedQuickEntry {
  amount: number;
  note: string;
  paymentMethod?: PaymentMethod;
  dateStr?: string;
  isSms: boolean;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function detectPaymentMethod(text: string): PaymentMethod | undefined {
  const lower = text.toLowerCase();
  if (/\b(upi|gpay|phonepe|paytm|bhim|vpa|@[a-z]{2,})\b/.test(lower)) return 'UPI';
  if (/\b(credit\s*card|debit\s*card|card|visa|mastercard|rupay|pos|spent\s+on\s+card)\b/.test(lower)) {
    return 'CARD';
  }
  if (/\b(cash|atm)\b/.test(lower)) return 'CASH';
  if (/\b(neft|imps|rtgs|net\s*banking|bank\s*transfer|ecs|nach|ach)\b/.test(lower)) return 'BANK';
  return undefined;
}

function parseRelativeOrAbsoluteDate(text: string, now: Date): string | undefined {
  const lower = text.toLowerCase();
  if (/\byesterday\b/.test(lower)) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return formatCalendarDate(d.getTime());
  }
  if (/\btoday\b/.test(lower)) {
    return formatCalendarDate(now.getTime());
  }

  // DD-MM-YYYY / DD/MM/YY / DD-MM-YY
  const dmy = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const mon = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12 && year >= 2000 && year <= 2099) {
      const d = new Date(year, mon - 1, day);
      if (d.getDate() === day && d.getMonth() === mon - 1) {
        return formatCalendarDate(d.getTime());
      }
    }
  }

  // DD-MMM-YYYY / DD MMM YY (e.g. 30-Dec-26)
  const dMonY = text.match(/\b(\d{1,2})[-\s/]([A-Za-z]{3})[A-Za-z]*[-\s/](\d{2,4})\b/);
  if (dMonY) {
    const day = Number(dMonY[1]);
    const monIdx = MONTH_INDEX[dMonY[2].toLowerCase()];
    let year = Number(dMonY[3]);
    if (year < 100) year += 2000;
    if (monIdx !== undefined && day >= 1 && day <= 31 && year >= 2000 && year <= 2099) {
      const d = new Date(year, monIdx, day);
      if (d.getDate() === day && d.getMonth() === monIdx) {
        return formatCalendarDate(d.getTime());
      }
    }
  }

  return undefined;
}

function cleanMerchantText(raw: string): string {
  return raw
    .replace(/\b(via|by|using|on|ref|utr|avl|bal|balance|info|not\s+you|call|sms|block)\b.*$/i, '')
    .replace(/\b(upi|gpay|phonepe|paytm|card|cash|bank|imps|neft|rtgs)\b/gi, '')
    .replace(/[*#@]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-:.,/\s]+|[-:.,/\s]+$/g, '')
    .trim()
    .slice(0, 60);
}

/**
 * Parses either an Indian bank/UPI debit SMS alert OR a short natural-language
 * expense snippet (e.g. "Coffee 180 UPI", "₹1,250 Swiggy card yesterday").
 */
export function parseQuickEntry(
  rawInput: string,
  now: Date = new Date()
): ParsedQuickEntry | null {
  const input = rawInput.trim();
  if (!input) return null;

  const isSms =
    /\b(debited|spent|withdrawn|sent|paid|avl\s*bal|a\/c|acct|account|utr|ref\s*no|vpa)\b/i.test(
      input
    ) && input.length >= 22;

  const paymentMethod = detectPaymentMethod(input);
  const dateStr = parseRelativeOrAbsoluteDate(input, now);

  // 1) Try currency-prefixed amount first: ₹1,250.50 / Rs. 450 / INR 999
  let amount = 0;
  let matchedAmountToken = '';
  const currencyMatch = input.match(
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (currencyMatch) {
    amount = Number(currencyMatch[1].replace(/,/g, ''));
    matchedAmountToken = currencyMatch[0];
  } else {
    // 2) Fallback: standalone number (skipping dates like 30-12-26 and account digits XX1234)
    const stripped = input
      .replace(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g, ' ')
      .replace(/\b\d{1,2}[-\s/](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\s/]\d{2,4}\b/gi, ' ')
      .replace(/\b(?:a\/c|acct|xx+|x{2,})\s*[\dx]+/gi, ' ')
      .replace(/\b(?:ref|utr|txn|id)[\s:#-]*[\w\d]+/gi, ' ');
    const numMatch = stripped.match(/\b(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)\b/);
    if (numMatch) {
      amount = Number(numMatch[1].replace(/,/g, ''));
      matchedAmountToken = numMatch[0];
    }
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return null;
  }

  let note = '';
  if (isSms) {
    // Common Indian bank SMS merchant markers: "to SWIGGY", "at STARBUCKS", "towards BESCOM", "VPA zomato@hdfc"
    const merchantMatch = input.match(
      /(?:\bto\s+vpa\s+|\bvpa\s+|\bto\s+|\bat\s+|\btowards\s+|\bfor\s+|\binfo[:\s-]+)([A-Za-z0-9@._&\-\s]{2,45})/i
    );
    if (merchantMatch) {
      let candidate = merchantMatch[1];
      if (candidate.includes('@')) {
        candidate = candidate.split('@')[0].replace(/[._-]+/g, ' ');
      }
      note = cleanMerchantText(candidate);
    }
    if (!note) {
      note = cleanMerchantText(
        input
          .replace(matchedAmountToken, ' ')
          .replace(/\b(dear\s+customer|your\s+a\/c|has\s+been\s+debited|debited\s+from|debited|credited|spent|paid)\b/gi, ' ')
      );
    }
  } else {
    // Short one-liner: remove matched amount, payment method keywords, and date words
    note = input
      .replace(matchedAmountToken, ' ')
      .replace(/\b(today|yesterday)\b/gi, ' ')
      .replace(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g, ' ')
      .replace(/\b(upi|gpay|phonepe|paytm|cash|card|bank|neft|imps)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[-:.,/\s]+|[-:.,/\s]+$/g, '')
      .trim()
      .slice(0, 60);
  }

  return {
    amount: Math.round(amount * 100) / 100,
    note,
    paymentMethod,
    dateStr,
    isSms,
  };
}
