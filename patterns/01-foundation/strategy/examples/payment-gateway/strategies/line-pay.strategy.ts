// Concrete Strategy: 2.0% fee with 0.5% cashback on large orders, simulates LINE Pay OAuth redirect flow

import type { Order, PaymentResult, PaymentStrategy } from '../types';
import { simulateNetworkDelay, generateId } from '../utils';

export class LinePayStrategy implements PaymentStrategy {
  readonly providerName = 'LINE Pay';
  readonly supportsCurrencies = ['TWD', 'JPY', 'THB'];

  private readonly feePercent = 0.02;

  constructor(
    private readonly channelId: string,
    private readonly _channelSecret: string, // used in production HMAC-SHA256 header signing
  ) {}

  estimateFee(amountCents: number): number {
    const baseFee = Math.round(amountCents * this.feePercent);
    // LINE Pay promotions reduce fees for large orders
    const cashback = amountCents >= 100000 ? Math.round(amountCents * 0.005) : 0;
    return Math.max(0, baseFee - cashback);
  }

  validate(order: Order): { valid: boolean; reason?: string } {
    if (!this.supportsCurrencies.includes(order.currency)) {
      return { valid: false, reason: `LINE Pay does not support ${order.currency}` };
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

    // Simulate LINE Pay's two-step: request payment URL, then confirm
    console.log(`[LinePay] Initiating request for order ${order.id} (channel: ${this.channelId})`);
    await simulateNetworkDelay(200); // LINE Pay involves a redirect round-trip

    const fee = this.estimateFee(order.amountCents);
    const cashback = order.amountCents >= 100000 ? Math.round(order.amountCents * 0.005) : 0;
    if (cashback > 0) {
      console.log(`[LinePay] Cashback applied: ${cashback} cents for large order`);
    }

    return {
      success: true,
      transactionId: `lp-${this.channelId}-${generateId()}`,
      feeApplied: fee,
      netAmountCents: order.amountCents - fee,
      processingTimeMs: Date.now() - start,
    };
  }
}
