import { describe, it, expect, vi } from 'vitest';
import {
  PaymentContext,
  CreditCardStrategy,
  LinePayStrategy,
  ApplePayStrategy,
  FunctionalPaymentContext,
  makeCryptoCharger,
  type Order,
  type PaymentStrategy,
  type PaymentResult,
} from './strategy.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const baseOrder: Order = {
  id: 'test-order-001',
  amountCents: 10000, // TWD 100
  currency: 'TWD',
  customerId: 'cust-test-1',
};

const largeOrder: Order = {
  ...baseOrder,
  id: 'test-order-large',
  amountCents: 200000, // TWD 2000 — triggers LINE Pay cashback
};

// ─── Test 1: Core Behavior — Same Context, Different Strategies, Different Results ──

describe('Strategy: core behavior — same context, different results per strategy', () => {
  it('applies credit card fee (2.9% + 30 fixed) to the charge', async () => {
    const context = new PaymentContext(new CreditCardStrategy('test-key', 30));
    const result = await context.processPayment(baseOrder);

    expect(result.success).toBe(true);
    // 2.9% of 10000 = 290, + 30 fixed = 320
    expect(result.feeApplied).toBe(320);
    expect(result.netAmountCents).toBe(10000 - 320); // 9680
    expect(result.transactionId).toMatch(/^cc-txn-/);
  });

  it('applies LINE Pay fee (2.0%) to the same order', async () => {
    const context = new PaymentContext(new LinePayStrategy('ch-001', 'secret'));
    const result = await context.processPayment(baseOrder);

    expect(result.success).toBe(true);
    // 2.0% of 10000 = 200
    expect(result.feeApplied).toBe(200);
    expect(result.netAmountCents).toBe(10000 - 200); // 9800
    expect(result.transactionId).toMatch(/^lp-txn-/);
  });

  it('applies zero fee with Apple Pay', async () => {
    const context = new PaymentContext(new ApplePayStrategy('merchant.com.test'));
    const result = await context.processPayment(baseOrder);

    expect(result.success).toBe(true);
    expect(result.feeApplied).toBe(0);
    expect(result.netAmountCents).toBe(baseOrder.amountCents);
    expect(result.transactionId).toMatch(/^ap-txn-/);
  });

  it('returns different fee rates per strategy via estimateFee', () => {
    const ccContext = new PaymentContext(new CreditCardStrategy('key', 30));
    const lpContext = new PaymentContext(new LinePayStrategy('ch', 'sec'));
    const apContext = new PaymentContext(new ApplePayStrategy('merch'));

    // Credit card: 2.9% of 10000 = 290 (before fixed fee — estimateFee is percentage only)
    expect(ccContext.estimateFee(10000)).toBe(290);
    // LINE Pay: 2.0% of 10000 = 200
    expect(lpContext.estimateFee(10000)).toBe(200);
    // Apple Pay: 0%
    expect(apContext.estimateFee(10000)).toBe(0);
  });

  it('returns error result (not exception) when credit card amount is too low', async () => {
    const context = new PaymentContext(new CreditCardStrategy('test-key', 30));
    const tinyOrder: Order = { ...baseOrder, amountCents: 10 };

    const result = await context.processPayment(tinyOrder);

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('AMOUNT_TOO_LOW');
    expect(result.feeApplied).toBe(0);
  });
});

// ─── Test 2: Extensibility — Add a Brand-New Strategy ────────────────────────

describe('Strategy: extensibility — new ConcreteStrategy works without modifying Context', () => {
  /**
   * BankTransferStrategy is a NEW payment method created entirely within this test.
   * It did not exist when PaymentContext was written.
   * We verify it integrates seamlessly — demonstrating the Open/Closed Principle.
   */
  class BankTransferStrategy implements PaymentStrategy {
    readonly providerName = 'Bank Transfer (ACH)';
    private readonly feePerTransfer = 50; // flat $0.50 TWD fee

    getFeeRate(): number {
      return 0; // flat fee, not percentage-based
    }

    async charge(order: Order): Promise<PaymentResult> {
      // Simulate a 2-day ACH settlement
      return {
        success: true,
        transactionId: `ach-${order.id}-${Date.now()}`,
        feeApplied: this.feePerTransfer,
        netAmountCents: order.amountCents - this.feePerTransfer,
      };
    }
  }

  it('new BankTransferStrategy works in PaymentContext without any Context changes', async () => {
    const context = new PaymentContext(new BankTransferStrategy());
    const result = await context.processPayment(baseOrder);

    expect(result.success).toBe(true);
    expect(result.feeApplied).toBe(50);
    expect(result.netAmountCents).toBe(baseOrder.amountCents - 50);
    expect(result.transactionId).toMatch(/^ach-/);
    expect(context.getProviderName()).toBe('Bank Transfer (ACH)');
  });

  it('estimateFee returns 0 for flat-fee strategy (getFeeRate = 0)', () => {
    const context = new PaymentContext(new BankTransferStrategy());
    // getFeeRate() is 0 for flat-fee strategies; the flat fee is applied inside charge()
    expect(context.estimateFee(10000)).toBe(0);
  });

  it('functional variant accepts a brand-new function strategy', async () => {
    // A "gift card" strategy expressed as a pure function — no class at all
    const giftCardCharge = async (order: Order): Promise<PaymentResult> => ({
      success: true,
      transactionId: `gc-${order.id}`,
      feeApplied: 0,
      netAmountCents: order.amountCents,
    });

    const context = new FunctionalPaymentContext(giftCardCharge);
    const result = await context.processPayment(baseOrder);

    expect(result.success).toBe(true);
    expect(result.feeApplied).toBe(0);
    expect(result.transactionId).toMatch(/^gc-/);
  });
});

// ─── Test 3: Strategy Can Be Swapped at Runtime ───────────────────────────────

describe('Strategy: runtime swap — strategy can change mid-lifecycle', () => {
  it('setStrategy() changes behavior for the next processPayment call', async () => {
    const context = new PaymentContext(new CreditCardStrategy('key', 30));

    // First charge: credit card
    const result1 = await context.processPayment(baseOrder);
    expect(result1.transactionId).toMatch(/^cc-txn-/);
    expect(result1.feeApplied).toBeGreaterThan(0);

    // Swap to Apple Pay at runtime
    context.setStrategy(new ApplePayStrategy('merchant.test'));
    const result2 = await context.processPayment(baseOrder);
    expect(result2.transactionId).toMatch(/^ap-txn-/);
    expect(result2.feeApplied).toBe(0); // Apple Pay has no merchant fee

    // Both results came from the same Context instance
    expect(result1.feeApplied).not.toBe(result2.feeApplied);
  });

  it('getProviderName() reflects the current strategy after swap', () => {
    const context = new PaymentContext(new CreditCardStrategy('key', 30));
    expect(context.getProviderName()).toBe('Credit Card (Visa/Mastercard)');

    context.setStrategy(new LinePayStrategy('ch', 'secret'));
    expect(context.getProviderName()).toBe('LINE Pay');

    context.setStrategy(new ApplePayStrategy('merchant'));
    expect(context.getProviderName()).toBe('Apple Pay');
  });

  it('LINE Pay applies cashback on large orders when swapped to after initial charge', async () => {
    const context = new PaymentContext(new CreditCardStrategy('key', 30));

    // Small order — no cashback expected with any provider
    const smallResult = await context.processPayment(baseOrder);
    expect(smallResult.feeApplied).toBe(320); // 2.9% of 10000 + 30

    // Swap to LINE Pay and process large order — cashback should reduce net fee
    context.setStrategy(new LinePayStrategy('ch', 'secret'));
    const largeResult = await context.processPayment(largeOrder);

    // Standard 2% fee on 200000 = 4000, but cashback: 0.5% of 200000 = 1000
    // Net fee = 4000 - 1000 = 3000
    expect(largeResult.feeApplied).toBe(3000);
    expect(largeResult.netAmountCents).toBe(200000 - 3000); // 197000
  });

  it('functional context supports runtime strategy swap via setStrategy', async () => {
    const cryptoCharge = makeCryptoCharger('0xABCDEF');
    const context = new FunctionalPaymentContext(cryptoCharge);

    const result1 = await context.processPayment(baseOrder);
    expect(result1.transactionId).toMatch(/^0x/);

    // Swap to a mock strategy
    const mockCharge = vi.fn().mockResolvedValue({
      success: true,
      transactionId: 'mock-txn-1',
      feeApplied: 0,
      netAmountCents: baseOrder.amountCents,
    });

    context.setStrategy(mockCharge);
    const result2 = await context.processPayment(baseOrder);

    expect(result2.transactionId).toBe('mock-txn-1');
    expect(mockCharge).toHaveBeenCalledWith(baseOrder);
    expect(mockCharge).toHaveBeenCalledTimes(1);
  });
});
