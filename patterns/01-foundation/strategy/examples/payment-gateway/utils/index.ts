// ─── Pure Utility Functions ───────────────────────────────────────────────────
// No class instantiation, no pattern logic — only stateless helpers.

export function simulateNetworkDelay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function generateId(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

/**
 * Format an amount in cents as a decimal string.
 * e.g. formatCurrency(299900, 'TWD') → 'TWD 2999.00'
 */
export function formatCurrency(cents: number, currency?: string): string {
  const formatted = (cents / 100).toFixed(2);
  return currency ? `${currency} ${formatted}` : formatted;
}

/**
 * Format a receipt block from a PaymentResult.
 */
export function formatReceipt(params: {
  orderId: string;
  customerId: string;
  items: ReadonlyArray<{ name: string; quantity: number; priceCents: number }>;
  amountCents: number;
  currency: string;
  feeApplied: number;
  netAmountCents: number;
  transactionId?: string;
  providerName: string;
}): string {
  return [
    `=== Receipt ===`,
    `Order: ${params.orderId}`,
    `Customer: ${params.customerId}`,
    `Items: ${params.items.map(i => `${i.name} x${i.quantity}`).join(', ')}`,
    `Subtotal: ${formatCurrency(params.amountCents, params.currency)}`,
    `Fee (${params.providerName}): ${formatCurrency(params.feeApplied, params.currency)}`,
    `Net received: ${formatCurrency(params.netAmountCents, params.currency)}`,
    `Transaction ID: ${params.transactionId ?? 'N/A'}`,
    `===============`,
  ].join('\n');
}

export function separator(title: string): void {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  ${title}`);
  console.log('─'.repeat(60));
}
