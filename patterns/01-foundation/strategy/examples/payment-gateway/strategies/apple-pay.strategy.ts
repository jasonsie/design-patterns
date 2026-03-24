// Concrete Strategy: zero merchant fee — Apple charges issuing banks, not merchants; device-side biometric auth

import type { Order, PaymentResult, PaymentStrategy } from '../types';
import { simulateNetworkDelay, generateId } from '../utils';

export class ApplePayStrategy implements PaymentStrategy {
  readonly providerName = 'Apple Pay';
  readonly supportsCurrencies = ['TWD', 'USD', 'EUR', 'GBP', 'JPY', 'AUD'];

  constructor(private readonly merchantIdentifier: string) {}

  estimateFee(_amountCents: number): number {
    return 0; // Apple charges issuers, not merchants
  }

  validate(order: Order): { valid: boolean; reason?: string } {
    if (!this.supportsCurrencies.includes(order.currency)) {
      return { valid: false, reason: `Currency ${order.currency} not supported by Apple Pay` };
    }
    return { valid: true };
  }

  async charge(order: Order): Promise<PaymentResult> {
    const start = Date.now();

    const validation = this.validate(order);
    if (!validation.valid) {
      return {
        success: false,
        errorCode: 'UNSUPPORTED_CURRENCY',
        errorMessage: validation.reason,
        feeApplied: 0,
        netAmountCents: 0,
        processingTimeMs: Date.now() - start,
      };
    }

    // Simulate device-side biometric + Apple's payment network
    console.log(`[ApplePay] Processing payment for merchant ${this.merchantIdentifier}`);
    await simulateNetworkDelay(80); // Apple Pay is fast — device handles auth locally

    return {
      success: true,
      transactionId: `ap-${this.merchantIdentifier}-${generateId()}`,
      feeApplied: 0,
      netAmountCents: order.amountCents,
      processingTimeMs: Date.now() - start,
    };
  }
}
