import { describe, expect, it } from 'vitest';
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from './money';

describe('formatPaise', () => {
  it('formats zero paise as ₹0.00', () => {
    expect(formatPaise(0)).toBe('₹0.00');
  });

  it('formats sub-rupee amounts with two decimals', () => {
    expect(formatPaise(199)).toBe('₹1.99');
  });

  it('formats whole rupees with Indian digit grouping', () => {
    expect(formatPaise(123456)).toBe('₹1,234.56');
    expect(formatPaise(79900)).toBe('₹799.00');
  });
});

describe('rupeesToPaise', () => {
  it('converts rupee amounts to integer paise', () => {
    expect(rupeesToPaise('499.99')).toBe(49999);
    expect(rupeesToPaise(100)).toBe(10000);
    expect(rupeesToPaise('0.01')).toBe(1);
  });

  it('rounds fractional paise to the nearest whole paise', () => {
    expect(rupeesToPaise('10.005')).toBe(1001);
  });

  it('returns NaN for invalid or negative input', () => {
    expect(rupeesToPaise('abc')).toBeNaN();
    expect(rupeesToPaise('')).toBeNaN();
    expect(rupeesToPaise('-5')).toBeNaN();
  });
});

describe('paiseToRupeesInput', () => {
  it('renders paise as an editable rupee string', () => {
    expect(paiseToRupeesInput(79900)).toBe('799');
    expect(paiseToRupeesInput(49999)).toBe('499.99');
    expect(paiseToRupeesInput(0)).toBe('0');
  });
});
