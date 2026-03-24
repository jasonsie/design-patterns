// Concrete Strategy: 2.9% + fixed 30-cent fee, simulates a PCI-compliant Stripe-like gateway

import type { Order, PaymentResult, PaymentStrategy } from '../types';
import { simulateNetworkDelay, generateId } from '../utils';

export class CreditCardStrategy implements PaymentStrategy {
  readonly providerName = 'Credit Card';
  readonly supportsCurrencies = ['TWD', 'USD', 'EUR', 'JPY'];

  constructor(
    private readonly apiKey: string,
    private readonly feePercent: number = 0.029,
    private readonly fixedFeeCents: number = 30,
  ) {}

  estimateFee(amountCents: number): number {
    return Math.round(amountCents * this.feePercent) + this.fixedFeeCents;
  }

  validate(order: Order): { valid: boolean; reason?: string } {
    if (!this.supportsCurrencies.includes(order.currency)) {
      return { valid: false, reason: `Currency ${order.currency} not supported` };
    }
    if (order.amountCents < 50) {
      return { valid: false, reason: 'Minimum charge is 50 cents' };
    }
    return { valid: true };
  }

  async charge(order: Order): Promise<PaymentResult> {
    const start = Date.now();

    const validation = this.validate(order);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'VALIDATION_FAILED',
        errorMessage: validation.reason,
        feeApplied: 0,
        netAmountCents: 0,
        processingTimeMs: Date.now() - start,
      };
    }

    // Simulate API call to card gateway (key: apiKey used for auth header in production)
    console.log(`[CreditCard] Charging via gateway (key: ${this.apiKey.slice(0, 4)}...)`);
    await simulateNetworkDelay(120); // card gateway is ~120ms

    const fee = this.estimateFee(order.amountCents);
    return {
      success: true,
      transactionId: `cc-${generateId()}`,
      feeApplied: fee,
      netAmountCents: order.amountCents - fee,
      processingTimeMs: Date.now() - start,
    };
  }
}
