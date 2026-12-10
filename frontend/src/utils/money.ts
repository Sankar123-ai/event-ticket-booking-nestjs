/**
 * Money conversion at the UI edge. The backend speaks integer
 * paise everywhere; rupees exist only in what the user sees and
 * types. Keeping the conversion in one module means no component
 * ever does float money math inline.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});

/** 123456 paise -> "₹1,234.56" (Indian digit grouping). */
export function formatPaise(paise: number): string {
  return inrFormatter.format(paise / 100);
}

/**
 * Parses a rupee amount typed by the user into integer paise.
 * Returns NaN for empty, non-numeric, or negative input so form
 * validation can reject it with a clear message.
 */
export function rupeesToPaise(input: string | number): number {
  // Number('') is 0, so empty input must be rejected explicitly.
  const value =
    typeof input === 'number'
      ? input
      : String(input).trim() === ''
        ? NaN
        : Number(String(input).trim());
  if (!Number.isFinite(value) || value < 0) {
    return NaN;
  }
  return Math.round(value * 100);
}

/** 49999 paise -> "499.99"; whole rupees drop the decimals. */
export function paiseToRupeesInput(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}
