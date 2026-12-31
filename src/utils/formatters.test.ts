import { describe, expect, it } from 'vitest';
import { sanitizeNumericInput } from './formatters';

describe('sanitizeNumericInput', () => {
  it('allows clearing to empty string without snapping back to 0', () => {
    expect(sanitizeNumericInput('')).toBe('');
    expect(sanitizeNumericInput('', { allowDecimal: true })).toBe('');
  });

  it('strips accidental leading zeros when typing digits after 0', () => {
    expect(sanitizeNumericInput('017894')).toBe('17894');
    expect(sanitizeNumericInput('00017894')).toBe('17894');
    expect(sanitizeNumericInput('000')).toBe('0');
    expect(sanitizeNumericInput('0')).toBe('0');
  });

  it('strips non-digit characters and respects maxDigits', () => {
    expect(sanitizeNumericInput('17,894')).toBe('17894');
    expect(sanitizeNumericInput('-17894')).toBe('17894');
    expect(sanitizeNumericInput('123456789', { maxDigits: 8 })).toBe('12345678');
  });

  it('supports decimals cleanly while stripping leading integer zeros', () => {
    expect(sanitizeNumericInput('017894.5', { allowDecimal: true })).toBe('17894.5');
    expect(sanitizeNumericInput('0.75', { allowDecimal: true })).toBe('0.75');
    expect(sanitizeNumericInput('00.759', { allowDecimal: true, maxDecimals: 2 })).toBe('0.75');
    expect(sanitizeNumericInput('9.5.2', { allowDecimal: true })).toBe('9.52');
  });
});
