import { formatCalendarDate } from './dates';
import { matchMerchantRule, readMerchantRules } from './merchantRules';
import { toMinorUnits } from './money';
import { Category, Expense, PaymentMethod } from '../types/models';
import { MAX_TIMESTAMP_MS, MIN_TIMESTAMP_MS } from '../utils/firestoreSanitizers';

export interface ParsedImportRow {
  id: string;
  dateMs: number;
  dateStr: string;
  categoryName: string;
  guessedCategory: boolean;
  note: string;
  amount: number;
  paymentMethod: PaymentMethod;
  isDuplicate: boolean;
  selected: boolean;
}

const VALID_METHODS: PaymentMethod[] = ['UPI', 'CASH', 'CARD', 'BANK'];

const MERCHANT_CATEGORY_RULES: { keywords: string[]; category: string }[] = [
  {
    keywords: [
      'swiggy',
      'zomato',
      'zepto',
      'blinkit',
      'instamart',
      'bigbasket',
      'dmart',
      'reliance fresh',
      'starbucks',
      'dominos',
      'mcdonald',
      'kfc',
      'burger',
      'cafe',
      'restaurant',
      'bakery',
      'food',
      'grocery',
      'groceries',
      'milk',
      'chai',
      'coffee',
    ],
    category: 'Food',
  },
  {
    keywords: [
      'uber',
      'ola',
      'rapido',
      'irctc',
      'metro',
      'indigo',
      'air india',
      'petrol',
      'diesel',
      'hpcl',
      'bpcl',
      'iocl',
      'fastag',
      'toll',
      'parking',
      'train',
      'flight',
      'cab',
      'fuel',
      'auto',
    ],
    category: 'Transport',
  },
  {
    keywords: [
      'amazon',
      'flipkart',
      'myntra',
      'ajio',
      'meesho',
      'nykaa',
      'croma',
      'reliance digital',
      'decathlon',
      'ikea',
      'zara',
      'h&m',
      'mall',
      'shopping',
    ],
    category: 'Shopping',
  },
  {
    keywords: [
      'netflix',
      'spotify',
      'prime',
      'hotstar',
      'youtube',
      'jio',
      'airtel',
      'vi ',
      'bsnl',
      'electricity',
      'bescom',
      'tata power',
      'mseb',
      'broadband',
      'wifi',
      'fiber',
      'water bill',
      'gas bill',
      'rent',
      'recharge',
      'maintenance',
      'insurance',
      'emi',
      'bill',
    ],
    category: 'Bills',
  },
  {
    keywords: [
      'apollo',
      'pharmeasy',
      '1mg',
      'netmeds',
      'medplus',
      'hospital',
      'clinic',
      'doctor',
      'pharmacy',
      'medicine',
      'health',
      'dental',
      'lab',
      'cult',
      'gym',
    ],
    category: 'Health',
  },
  {
    keywords: [
      'bookmyshow',
      'pvr',
      'inox',
      'movie',
      'cinema',
      'gaming',
      'steam',
      'playstation',
      'concert',
      'event',
    ],
    category: 'Entertainment',
  },
];

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseFlexibleDate(raw: string): number | null {
  const clean = raw.replace(/^'/, '').trim();
  if (!clean) return null;

  // Match DD/MM/YYYY, DD-MM-YYYY, or DD/MM/YY
  const dmy = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const yrRaw = Number(dmy[3]);
    const year = yrRaw < 100 ? 2000 + yrRaw : yrRaw;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000 && year <= 2099) {
      const dt = new Date(year, month - 1, day, 12, 0, 0);
      if (dt.getMonth() + 1 === month && dt.getDate() === day) {
        return dt.getTime();
      }
    }
  }

  // Fallback standard ISO / JS date string
  const parsed = Date.parse(clean);
  if (!Number.isNaN(parsed) && parsed >= MIN_TIMESTAMP_MS && parsed <= MAX_TIMESTAMP_MS) {
    return Math.round(parsed);
  }
  return null;
}

function normalizeNoteKey(note: string): string {
  return note.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function guessCategoryFromMerchant(
  text: string,
  categories: Category[]
): string {
  const learned = matchMerchantRule(text, readMerchantRules());
  if (learned) {
    const exactLearned = categories.find(
      (c) => c.name.toLowerCase() === learned.categoryName.toLowerCase()
    );
    if (exactLearned) return exactLearned.name;
  }

  const lower = text.toLowerCase();
  for (const rule of MERCHANT_CATEGORY_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      const match = categories.find(
        (c) => c.name.toLowerCase() === rule.category.toLowerCase()
      );
      if (match) return match.name;
      // Fallback: partial match on user's custom/renamed categories
      const partial = categories.find((c) =>
        c.name.toLowerCase().includes(rule.category.toLowerCase().slice(0, 4))
      );
      if (partial) return partial.name;
    }
  }
  return categories.find((c) => c.name.toLowerCase() === 'other')?.name
    ?? categories[0]?.name
    ?? 'Other';
}

function guessMethodFromText(text: string): PaymentMethod {
  const lower = text.toLowerCase();
  if (lower.includes('upi') || lower.includes('gpay') || lower.includes('phonepe') || lower.includes('paytm')) {
    return 'UPI';
  }
  if (lower.includes('pos') || lower.includes('card') || lower.includes('visa') || lower.includes('mastercard')) {
    return 'CARD';
  }
  if (lower.includes('atm') || lower.includes('cash')) {
    return 'CASH';
  }
  if (lower.includes('neft') || lower.includes('imps') || lower.includes('rtgs') || lower.includes('nach') || lower.includes('ecs')) {
    return 'BANK';
  }
  return 'UPI';
}

function buildDuplicateSet(existingExpenses: Expense[]): Set<string> {
  const set = new Set<string>();
  for (const e of existingExpenses) {
    const dayKey = formatCalendarDate(e.date);
    const amtKey = toMinorUnits(e.amount);
    set.add(`${dayKey}|${amtKey}|${normalizeNoteKey(e.note)}`);
    set.add(`${dayKey}|${amtKey}`);
  }
  return set;
}

function isRowDuplicate(
  dupSet: Set<string>,
  dateStr: string,
  amount: number,
  note: string
): boolean {
  const amtKey = toMinorUnits(amount);
  const norm = normalizeNoteKey(note);
  if (norm && dupSet.has(`${dateStr}|${amtKey}|${norm}`)) return true;
  // Same day + exact amount with empty note counts as duplicate too
  if (!norm && dupSet.has(`${dateStr}|${amtKey}`)) return true;
  return false;
}

function parseAmountCell(raw: string): number {
  const cleaned = raw.replace(/[₹,\s'"()]/g, '').replace(/cr|dr/gi, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 999_999) : 0;
}

export function parseImportStatement(
  rawText: string,
  isJson: boolean,
  existingExpenses: Expense[],
  categories: Category[],
  maxRows = 100
): ParsedImportRow[] {
  const text = rawText.replace(/^\uFEFF/, '');
  const dupSet = buildDuplicateSet(existingExpenses);
  const rows: ParsedImportRow[] = [];

  if (isJson) {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const rawList = Array.isArray(parsed.expenses)
      ? parsed.expenses
      : Array.isArray(parsed.expensesCurrentMonth)
      ? parsed.expensesCurrentMonth
      : [];
    for (const item of rawList) {
      if (rows.length >= maxRows) break;
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const amt = Number(obj.amount);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      const rawDate = Number(obj.date ?? obj.spentAt);
      const dateMs =
        Number.isFinite(rawDate) && rawDate >= MIN_TIMESTAMP_MS && rawDate <= MAX_TIMESTAMP_MS
          ? Math.round(rawDate)
          : Date.now();
      const dateStr = formatCalendarDate(dateMs);
      const note = String(obj.note ?? '').trim().slice(0, 100);
      const rawCat = String(obj.categoryName ?? '').trim();
      const exactCat = categories.find(
        (c) => c.name.toLowerCase() === rawCat.toLowerCase()
      );
      const categoryName = exactCat
        ? exactCat.name
        : guessCategoryFromMerchant(`${rawCat} ${note}`, categories);
      const rawMethod = String(obj.paymentMethod ?? 'UPI').toUpperCase() as PaymentMethod;
      const isDuplicate = isRowDuplicate(dupSet, dateStr, amt, note);
      rows.push({
        id: `imp_${rows.length}_${dateMs}`,
        dateMs,
        dateStr,
        categoryName,
        guessedCategory: !exactCat,
        note,
        amount: Math.min(amt, 999_999),
        paymentMethod: VALID_METHODS.includes(rawMethod) ? rawMethod : 'UPI',
        isDuplicate,
        selected: !isDuplicate,
      });
    }
    return rows;
  }

  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return rows;

  // Locate header row (some Indian bank CSVs put metadata rows above headers)
  let headerLineIdx = 0;
  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const low = lines[i].toLowerCase();
    if (
      low.includes('date') &&
      (low.includes('amount') || low.includes('debit') || low.includes('withdrawal'))
    ) {
      headerLineIdx = i;
      break;
    }
  }

  const header = parseCsvLine(lines[headerLineIdx]).map((h) => h.trim().toLowerCase());
  const dateIdx = header.findIndex((h) => h.includes('date'));
  const catIdx = header.findIndex((h) => h.includes('category'));
  const noteIdx = header.findIndex(
    (h) =>
      h.includes('note') ||
      h.includes('narration') ||
      h.includes('description') ||
      h.includes('merchant') ||
      h.includes('particular')
  );
  const methodIdx = header.findIndex((h) => h.includes('method') || h.includes('mode'));
  const debitIdx = header.findIndex((h) => h.includes('debit') || h.includes('withdrawal'));
  const creditIdx = header.findIndex((h) => h.includes('credit') || h.includes('deposit'));
  const amtIdx = header.findIndex((h) => h.includes('amount'));
  const typeIdx = header.findIndex((h) => h === 'type' || h.includes('dr/cr') || h.includes('cr/dr'));

  if (debitIdx === -1 && amtIdx === -1) return rows;

  for (let i = headerLineIdx + 1; i < lines.length && rows.length < maxRows; i++) {
    const cols = parseCsvLine(lines[i]);

    // Skip pure credit rows in bank statements
    let amt = 0;
    if (debitIdx >= 0) {
      amt = parseAmountCell(cols[debitIdx] ?? '');
      if (amt <= 0) {
        const credit = creditIdx >= 0 ? parseAmountCell(cols[creditIdx] ?? '') : 0;
        if (credit > 0) continue;
      }
    } else if (amtIdx >= 0) {
      const rawAmtStr = (cols[amtIdx] ?? '').trim();
      const rowType = typeIdx >= 0 ? (cols[typeIdx] ?? '').trim().toLowerCase() : '';
      if (/\bcr\b|credit/i.test(rawAmtStr) || rowType === 'cr' || rowType === 'credit') {
        continue;
      }
      amt = parseAmountCell(rawAmtStr);
    }
    if (amt <= 0) continue;

    const parsedDate = dateIdx >= 0 ? parseFlexibleDate(cols[dateIdx] ?? '') : null;
    const dateMs = parsedDate ?? Date.now();
    const dateStr = formatCalendarDate(dateMs);

    const cleanNote = noteIdx >= 0 ? (cols[noteIdx] ?? '').replace(/^'/, '').trim().slice(0, 100) : '';
    const rawCat = catIdx >= 0 ? (cols[catIdx] ?? '').replace(/^'/, '').trim() : '';
    const exactCat = rawCat
      ? categories.find((c) => c.name.toLowerCase() === rawCat.toLowerCase())
      : undefined;
    const categoryName = exactCat
      ? exactCat.name
      : guessCategoryFromMerchant(`${rawCat} ${cleanNote}`, categories);

    const rawMethod =
      methodIdx >= 0 ? (cols[methodIdx] ?? '').trim().toUpperCase() : '';
    const paymentMethod = VALID_METHODS.includes(rawMethod as PaymentMethod)
      ? (rawMethod as PaymentMethod)
      : guessMethodFromText(cleanNote);

    const isDuplicate = isRowDuplicate(dupSet, dateStr, amt, cleanNote);

    rows.push({
      id: `imp_${rows.length}_${dateMs}`,
      dateMs,
      dateStr,
      categoryName,
      guessedCategory: !exactCat,
      note: cleanNote,
      amount: amt,
      paymentMethod,
      isDuplicate,
      selected: !isDuplicate,
    });
  }

  return rows;
}
