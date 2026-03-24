import type { CartItem, CartSummary, Currency } from '../types/index.js';

// ─── Formatting Helpers ───────────────────────────────────────────────────────

/**
 * Format a price (in cents) as a human-readable currency string.
 * e.g., 299900 TWD → "TWD 2,999"
 */
export function formatPrice(cents: number, currency: Currency = 'TWD'): string {
  const major = cents / 100;
  return `${currency} ${major.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

/**
 * Format a discount rate as a percentage string.
 * e.g., 0.8 → "20% off"
 */
export function formatDiscount(rate: number): string {
  const pct = Math.round((1 - rate) * 100);
  return `${pct}% off`;
}

// ─── Tree Rendering ───────────────────────────────────────────────────────────

/**
 * Render the entire cart item tree to a string.
 * Delegates to each item's renderUI() — works uniformly on products and bundles.
 *
 * @param items  top-level CartItem array (from CartService.getItems())
 * @param currency  display currency
 */
export function renderTree(items: readonly CartItem[], currency: Currency = 'TWD'): string {
  const lines: string[] = ['Shopping Cart:'];
  for (const item of items) {
    lines.push(item.renderUI(1));
  }
  return lines.join('\n');
}

// ─── Discount Calculation ─────────────────────────────────────────────────────

/**
 * Calculate the savings amount for a cart summary.
 * Returns a formatted savings string for display.
 */
export function formatSavings(summary: CartSummary): string {
  if (summary.totalSavings <= 0) return 'No discount applied';
  const pct = Math.round((summary.totalSavings / summary.basePrice) * 100);
  return `You save ${formatPrice(summary.totalSavings, summary.currency)} (${pct}% off total)`;
}

/**
 * Format a full receipt string from a CartSummary.
 */
export function formatReceipt(summary: CartSummary): string {
  const lines = [
    '─'.repeat(40),
    `  Items in cart:  ${summary.totalItems}`,
    `  Original price: ${formatPrice(summary.basePrice, summary.currency)}`,
    `  Final price:    ${formatPrice(summary.finalPrice, summary.currency)}`,
    `  ${formatSavings(summary)}`,
    '─'.repeat(40),
  ];
  return lines.join('\n');
}

/**
 * separator() — section divider for demo output.
 */
export function separator(label: string): void {
  const line = '─'.repeat(60);
  console.log(`\n${line}`);
  console.log(`  ${label}`);
  console.log(line);
}
