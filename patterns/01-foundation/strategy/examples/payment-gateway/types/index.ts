// ─── Domain Types ─────────────────────────────────────────────────────────────
// Pure type/interface declarations only — zero implementation logic.

export type Currency = 'TWD' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'AUD' | 'THB' | 'USDC';

export type PaymentStatus = 'success' | 'failed' | 'pending';

export interface Order {
  readonly id: string;
  /** Amount in smallest currency unit (e.g., TWD cents, USD cents) */
  readonly amountCents: number;
  readonly currency: string;
  readonly customerId: string;
  readonly items: ReadonlyArray<{ name: string; quantity: number; priceCents: number }>;
}

export interface PaymentResult {
  readonly success: boolean;
  readonly transactionId?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  /** Fee charged by this provider, in smallest currency unit */
  readonly feeApplied: number;
  /** Amount actually received after fee deduction */
  readonly netAmountCents: number;
  readonly processingTimeMs: number;
}

/**
 * PaymentStrategy — the contract every payment method must fulfill.
 *
 * This is the only thing CheckoutService knows about payment providers.
 * It never imports CreditCardStrategy, LinePayStrategy, etc.
 */
export interface PaymentStrategy {
  readonly providerName: string;
  readonly supportsCurrencies: ReadonlyArray<string>;

  /** Execute the payment algorithm */
  charge(order: Order): Promise<PaymentResult>;

  /** Estimate the fee for display before confirmation */
  estimateFee(amountCents: number): number;

  /** Validate whether this strategy can process the order */
  validate(order: Order): { valid: boolean; reason?: string };
}
