import type { Order, PaymentResult, PaymentStrategy } from '../types';
import { formatCurrency, formatReceipt } from '../utils';

/**
 * CheckoutService — the Context.
 *
 * This is the core checkout logic. Notice:
 *   - It imports NO concrete strategy classes
 *   - It uses ONLY the PaymentStrategy interface
 *   - Adding a new payment method requires ZERO changes here
 *
 * This service handles: cart validation, strategy selection, payment execution,
 * receipt generation, and failure recovery.
 */
export class CheckoutService {
  private strategy: PaymentStrategy;

  constructor(strategy: PaymentStrategy) {
    this.strategy = strategy;
  }

  setStrategy(strategy: PaymentStrategy): void {
    this.strategy = strategy;
    console.log(`  → Payment method set to: ${strategy.providerName}`);
  }

  getPaymentMethodName(): string {
    return this.strategy.providerName;
  }

  estimateFee(order: Order): { subtotal: number; estimatedFee: number; estimatedTotal: number } {
    const fee = this.strategy.estimateFee(order.amountCents);
    return {
      subtotal: order.amountCents,
      estimatedFee: fee,
      estimatedTotal: order.amountCents + fee,
    };
  }

  async processPayment(order: Order): Promise<{ order: Order; payment: PaymentResult; receipt?: string }> {
    console.log(`\n  Processing checkout for order ${order.id}...`);
    console.log(`  Provider: ${this.strategy.providerName}`);
    console.log(`  Amount: ${formatCurrency(order.amountCents, order.currency)}`);

    // Pre-validate before charging
    const validation = this.strategy.validate(order);
    if (!validation.valid) {
      console.log(`  ✗ Validation failed: ${validation.reason}`);
      return {
        order,
        payment: {
          success: false,
          errorCode: 'PRE_VALIDATION_FAILED',
          errorMessage: validation.reason,
          feeApplied: 0,
          netAmountCents: 0,
          processingTimeMs: 0,
        },
      };
    }

    // Delegate to the strategy — this is the key delegation
    const result = await this.strategy.charge(order);

    if (result.success) {
      const receipt = formatReceipt({
        orderId: order.id,
        customerId: order.customerId,
        items: order.items,
        amountCents: order.amountCents,
        currency: order.currency,
        feeApplied: result.feeApplied,
        netAmountCents: result.netAmountCents,
        transactionId: result.transactionId,
        providerName: this.strategy.providerName,
      });
      console.log(`  ✓ Payment successful!`);
      console.log(`    Transaction: ${result.transactionId}`);
      console.log(`    Fee: ${formatCurrency(result.feeApplied)} | Net: ${formatCurrency(result.netAmountCents, order.currency)}`);
      console.log(`    Time: ${result.processingTimeMs}ms`);
      return { order, payment: result, receipt };
    } else {
      console.log(`  ✗ Payment failed: [${result.errorCode}] ${result.errorMessage}`);
      return { order, payment: result };
    }
  }
}
