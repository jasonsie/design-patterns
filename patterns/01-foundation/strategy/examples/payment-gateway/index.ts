/**
 * Strategy Pattern — Real-World Example
 * Domain: E-Commerce Payment Gateway
 *
 * Run: npx tsx patterns/strategy/examples/payment-gateway/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Strategy):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   async function processPayment(order: Order, method: string) {
 *     if (method === 'credit-card') {
 *       // 20 lines: call Stripe, calculate fee, handle CVV error...
 *     } else if (method === 'line-pay') {
 *       // 25 lines: OAuth flow, webhook, cashback logic...
 *     } else if (method === 'apple-pay') {
 *       // 15 lines: merchant session, decrypt token...
 *     }
 *     // Adding crypto? Add another else-if. Adding BNPL? Another.
 *     // This function grows without bound and any change risks all providers.
 *   }
 *
 * Every new payment method:
 *   1. Modifies a function that already works (violates Open/Closed)
 *   2. Makes the function harder to test (you must test all paths together)
 *   3. Makes it impossible to ship one payment method without risking others
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Strategy pattern):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Encapsulate each payment algorithm behind a common interface.
 * The checkout flow depends only on that interface — never on a concrete class.
 * Adding a new payment method = adding a new class. Zero existing code changes.
 */

import type { Order, PaymentResult, PaymentStrategy } from './types';
import { CreditCardStrategy, LinePayStrategy, ApplePayStrategy } from './strategies';
import { CheckoutService } from './services';
import { formatCurrency, formatReceipt, separator, simulateNetworkDelay, generateId } from './utils';

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Strategy Pattern — E-Commerce Payment Gateway Demo     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  // Sample order
  const order: Order = {
    id: 'ORD-2024-0042',
    amountCents: 299900, // TWD 2,999
    currency: 'TWD',
    customerId: 'cust-007',
    items: [
      { name: 'TypeScript Course', quantity: 1, priceCents: 199900 },
      { name: 'Design Patterns eBook', quantity: 2, priceCents: 50000 },
    ],
  };

  // ── Scene 1: Credit Card checkout ─────────────────────────────────────────

  separator('Scene 1: User selects Credit Card at checkout');

  const checkout = new CheckoutService(
    new CreditCardStrategy('sk_live_demo_key', 0.029, 30),
  );

  const estimate1 = checkout.estimateFee(order);
  console.log(`\n  Estimated fees: ${formatCurrency(estimate1.estimatedFee, 'TWD')}`);

  const result1 = await checkout.processPayment(order);
  if (result1.receipt) {
    console.log('\n' + result1.receipt.split('\n').map(l => '  ' + l).join('\n'));
  }

  // ── Scene 2: Runtime strategy swap — switch to LINE Pay ───────────────────

  separator('Scene 2: User switches to LINE Pay — runtime strategy swap');

  checkout.setStrategy(new LinePayStrategy('lp-channel-tw-001', 'lp-secret-xyz'));

  const estimate2 = checkout.estimateFee(order);
  console.log(`\n  Estimated fees with LINE Pay: ${formatCurrency(estimate2.estimatedFee, 'TWD')}`);
  console.log(`  (Large order cashback of 0.5% applied!)`);

  const result2 = await checkout.processPayment(order);
  if (result2.receipt) {
    console.log('\n' + result2.receipt.split('\n').map(l => '  ' + l).join('\n'));
  }

  // ── Scene 3: Apple Pay — zero merchant fee ────────────────────────────────

  separator('Scene 3: User uses Apple Pay — zero merchant fee');

  checkout.setStrategy(new ApplePayStrategy('merchant.com.myshop.tw'));

  const estimate3 = checkout.estimateFee(order);
  console.log(`\n  Estimated fees with Apple Pay: ${formatCurrency(estimate3.estimatedFee, 'TWD')}`);

  const result3 = await checkout.processPayment(order);
  if (result3.receipt) {
    console.log('\n' + result3.receipt.split('\n').map(l => '  ' + l).join('\n'));
  }

  // ── Scene 4: Open/Closed Principle — BankTransfer added post-launch ───────

  separator('Scene 4: New payment method — BankTransfer (added post-launch)');

  /**
   * Open/Closed Principle in action:
   * CheckoutService was written ONCE and is CLOSED for modification.
   * It is OPEN for extension — we simply inject a new class that implements
   * the PaymentStrategy interface. Zero lines in CheckoutService change.
   */
  class BankTransferStrategy implements PaymentStrategy {
    readonly providerName = 'Bank Transfer (ACH)';
    readonly supportsCurrencies = ['TWD', 'USD'];
    private readonly feePercent = 0.008; // 0.8% flat, no fixed fee

    estimateFee(amountCents: number): number {
      return Math.round(amountCents * this.feePercent);
    }

    validate(order: Order): { valid: boolean; reason?: string } {
      if (!this.supportsCurrencies.includes(order.currency)) {
        return { valid: false, reason: `Bank Transfer does not support ${order.currency}` };
      }
      if (order.amountCents < 10000) {
        return { valid: false, reason: 'Minimum bank transfer is 100 units' };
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

      console.log(`[BankTransfer] Initiating ACH transfer for order ${order.id}`);
      await simulateNetworkDelay(500); // ACH takes longer — batch processing

      const fee = this.estimateFee(order.amountCents);
      return {
        success: true,
        transactionId: `ach-${generateId()}`,
        feeApplied: fee,
        netAmountCents: order.amountCents - fee,
        processingTimeMs: Date.now() - start,
      };
    }
  }

  checkout.setStrategy(new BankTransferStrategy());
  console.log(`\n  BankTransferStrategy injected — CheckoutService code: UNCHANGED`);

  const result4 = await checkout.processPayment(order);
  if (result4.receipt) {
    console.log('\n' + result4.receipt.split('\n').map(l => '  ' + l).join('\n'));
  }

  // ── Summary ───────────────────────────────────────────────────────────────

  separator('Summary — What Strategy achieved');

  const ccFee = new CreditCardStrategy('').estimateFee(299900);
  const lpFee = new LinePayStrategy('', '').estimateFee(299900);
  const apFee = new ApplePayStrategy('').estimateFee(299900);
  const btFee = new BankTransferStrategy().estimateFee(299900);

  console.log(`
  CheckoutService was written ONCE and never modified.
  Four different payment methods were plugged in via setStrategy().

  Fee comparison for TWD 2,999 order:
    Credit Card:    ${formatCurrency(ccFee, 'TWD')} (2.9% + $0.30)
    LINE Pay:       ${formatCurrency(lpFee, 'TWD')} (2.0% - 0.5% cashback)
    Apple Pay:      ${formatCurrency(apFee, 'TWD')} (0%)
    Bank Transfer:  ${formatCurrency(btFee, 'TWD')} (0.8%)

  To add payment method #5, write one new class.
  Zero lines in CheckoutService change.
  `);
}

main().catch(console.error);
