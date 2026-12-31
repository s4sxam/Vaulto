import { Category } from '../types/models';

export const BAR_COLORS = [
  '#FF6B6B',
  '#0FA39A',
  '#F59E0B',
  '#3A86FF',
  '#E11D48',
  '#9333EA',
  '#1B8A4E',
  '#EA580C',
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat_1', name: 'Shopping', emoji: 'icon:shopping', colorHex: '#FF6B6B', isDefault: true },
  { id: 'cat_2', name: 'UPI Payment', emoji: 'icon:upi', colorHex: '#0FA39A', isDefault: true },
  { id: 'cat_3', name: 'Food & Dining', emoji: 'icon:food', colorHex: '#F59E0B', isDefault: true },
  { id: 'cat_4', name: 'Transport', emoji: 'icon:transport', colorHex: '#3A86FF', isDefault: true },
  { id: 'cat_5', name: 'Medical', emoji: 'icon:medical', colorHex: '#E11D48', isDefault: true },
  { id: 'cat_6', name: 'Festival', emoji: 'icon:festival', colorHex: '#9333EA', isDefault: true },
  { id: 'cat_7', name: 'Vegetables', emoji: 'icon:vegetables', colorHex: '#1B8A4E', isDefault: true },
  { id: 'cat_8', name: 'Snacks', emoji: 'icon:snacks', colorHex: '#EA580C', isDefault: true },
];

export const MAX_EXPENSE_AMOUNT = 999_999;

export const PAYMENT_METHODS: {
  id: 'UPI' | 'CASH' | 'CARD' | 'BANK';
  label: string;
  color: string;
}[] = [
  { id: 'UPI', label: 'UPI', color: '#0FA39A' },
  { id: 'CASH', label: 'Cash', color: '#1B8A4E' },
  { id: 'CARD', label: 'Card', color: '#3A86FF' },
  { id: 'BANK', label: 'Bank', color: '#8B2FC9' },
];
