/**
 * Strategy Pattern — Payment Processing Domain
 *
 * Intent (GoF): Define a family of algorithms, encapsulate each one, and make
 * them interchangeable. Strategy lets the algorithm vary independently from
 * the clients that use it.
 *
 * Participants:
 *   - PaymentStrategy   : the Strategy interface
 *   - CreditCardStrategy,
 *     LinePayStrategy,
 *     ApplePayStrategy  : ConcreteStrategy classes
 *   - PaymentContext     : the Context that delegates to the current strategy
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

export interface Order {
  readonly id: string;
  /** Amount in smallest currency unit (e.g., TWD = cents, USD = cents) */
  readonly amountCents: number;
  readonly currency: string;
  readonly customerId: string;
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
}

// ─── Strategy interface ───────────────────────────────────────────────────────

/**
 * PaymentStrategy — the Strategy interface.
 *
 * This is the stable abstraction the Context depends on.
 * Every concrete payment algorithm must satisfy this contract.
 * The Context never imports or references any concrete class.
 */
export interface PaymentStrategy {
  /** Human-readable provider name — used in logs and receipts */
  readonly providerName: string;

  /**
   * Execute the payment algorithm.
   * Returns a result regardless of success or failure — exceptions should be
   * caught internally and expressed as { success: false, errorCode: ... }.
   */
  charge(order: Order): Promise<PaymentResult>;

  /**
   * Return the fee rate as a decimal fraction.
   * e.g., 0.025 = 2.5%
   * Used by the Context to show estimated fees before confirmation.
   */
  getFeeRate(): number;
}

// ─── ConcreteStrategy 1: Credit Card ─────────────────────────────────────────

/**
 * CreditCardStrategy — ConcreteStrategy.
 *
 * Simulates a PCI-compliant card gateway (e.g., Stripe charge API).
 * Fee: 2.9% + $30 TWD fixed per transaction.
 */
export class CreditCardStrategy implements PaymentStrategy {
  readonly providerName = 'Credit Card (Visa/Mastercard)';

  /** Configuration injected via constructor — the strategy is stateless after construction */
  constructor(
    private readonly apiKey: string,
    private readonly fixedFeeCents: number = 30,
  ) {}

  getFeeRate(): number {
    return 0.029; // 2.9%
  }

  async charge(order: Order): Promise<PaymentResult> {
    // In production: call Stripe/PaymentIQ gateway with this.apiKey
    // Here we simulate the network call and fee calculation
    console.log(`[CreditCard] Charging ${order.amountCents} cents via gateway (key: ${this.apiKey.slice(0, 4)}...)`);

    const percentageFee = Math.round(order.amountCents * this.getFeeRate());
    const totalFee = percentageFee + this.fixedFeeCents;
    const netAmount = order.amountCents - totalFee;

    // Simulate occasional gateway errors
    if (order.amountCents < 50) {
      return {
        success: false,
        errorCode: 'AMOUNT_TOO_LOW',
        errorMessage: 'Minimum charge is 50 cents',
        feeApplied: 0,
        netAmountCents: 0,
      };
    }

    return {
      success: true,
      transactionId: `cc-txn-${Date.now()}`,
      feeApplied: totalFee,
      netAmountCents: netAmount,
    };
  }
}

// ─── ConcreteStrategy 2: LINE Pay ────────────────────────────────────────────

/**
 * LinePayStrategy — ConcreteStrategy.
 *
 * Simulates LINE Pay's OAuth + webhook confirmation flow.
 * Fee: 2.0% (LINE Pay charges merchants less than card networks).
 * In practice this would be async with a redirect URL; we simplify for demonstration.
 */
export class LinePayStrategy implements PaymentStrategy {
  readonly providerName = 'LINE Pay';

  constructor(
    private readonly channelId: string,
    private readonly channelSecret: string,
  ) {}

  getFeeRate(): number {
    return 0.02; // 2.0%
  }

  async charge(order: Order): Promise<PaymentResult> {
    console.log(`[LinePay] Initiating LINE Pay request for order ${order.id} (channel: ${this.channelId})`);

    // In production: POST to LINE Pay /v3/payments/request, then confirm via webhook
    const fee = Math.round(order.amountCents * this.getFeeRate());

    // Simulate LINE Pay's cashback scenario — some orders get a discount
    const cashbackApplied = order.amountCents >= 100000 ? Math.round(order.amountCents * 0.005) : 0;
    if (cashbackApplied > 0) {
      console.log(`[LinePay] Cashback applied: ${cashbackApplied} cents for large order`);
    }

    return {
      success: true,
      transactionId: `lp-txn-${this.channelId}-${Date.now()}`,
      feeApplied: fee - cashbackApplied,
      netAmountCents: order.amountCents - fee + cashbackApplied,
    };
  }
}

// ─── ConcreteStrategy 3: Apple Pay ───────────────────────────────────────────

/**
 * ApplePayStrategy — ConcreteStrategy.
 *
 * Simulates Apple Pay's device-side biometric authorization + merchant validation.
 * Fee: 0% platform fee from Apple to merchant (Apple charges banks, not merchants).
 */
export class ApplePayStrategy implements PaymentStrategy {
  readonly providerName = 'Apple Pay';

  constructor(private readonly merchantIdentifier: string) {}

  getFeeRate(): number {
    return 0.0; // Apple charges issuing banks, not merchants
  }

  async charge(order: Order): Promise<PaymentResult> {
    console.log(`[ApplePay] Processing payment for merchant ${this.merchantIdentifier}`);

    // In production: validate merchant session, decrypt Apple Pay token,
    // submit to card network via your payment processor
    return {
      success: true,
      transactionId: `ap-txn-${this.merchantIdentifier}-${Date.now()}`,
      feeApplied: 0,
      netAmountCents: order.amountCents,
    };
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────

/**
 * PaymentContext — the Context.
 *
 * Maintains a reference to a PaymentStrategy and delegates charge() to it.
 * The Context knows *nothing* about the concrete strategy — it only depends
 * on the PaymentStrategy interface.
 *
 * This is the "stable" part of the payment system.
 * The "variable" part lives in the ConcreteStrategies.
 */
export class PaymentContext {
  private strategy: PaymentStrategy;

  constructor(strategy: PaymentStrategy) {
    this.strategy = strategy;
  }

  /**
   * Swap the strategy at runtime.
   * This is what makes Strategy different from a simple policy passed at construction:
   * the context can change its algorithm mid-lifecycle.
   */
  setStrategy(strategy: PaymentStrategy): void {
    this.strategy = strategy;
  }

  /** Expose provider name so the UI can display "Paying with: LINE Pay" */
  getProviderName(): string {
    return this.strategy.providerName;
  }

  /** Estimate fees before committing to a charge */
  estimateFee(amountCents: number): number {
    return Math.round(amountCents * this.strategy.getFeeRate());
  }

  /**
   * Process the payment.
   * The Context adds cross-cutting concerns (logging, validation)
   * around the strategy's algorithm.
   */
  async processPayment(order: Order): Promise<PaymentResult> {
    console.log(`\n[PaymentContext] Processing order ${order.id} via "${this.strategy.providerName}"`);
    console.log(`[PaymentContext] Amount: ${order.amountCents} ${order.currency} | Estimated fee: ${this.estimateFee(order.amountCents)}`);

    const startTime = Date.now();
    const result = await this.strategy.charge(order); // <-- delegation to strategy
    const elapsed = Date.now() - startTime;

    if (result.success) {
      console.log(`[PaymentContext] SUCCESS txn=${result.transactionId} fee=${result.feeApplied} net=${result.netAmountCents} (${elapsed}ms)`);
    } else {
      console.log(`[PaymentContext] FAILED code=${result.errorCode} msg="${result.errorMessage}" (${elapsed}ms)`);
    }

    return result;
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Strategy — in TypeScript, a Strategy is just a function type.
 *
 * There's no need for a class when the algorithm has no mutable state.
 * Closures capture configuration; the function itself is the strategy.
 *
 * This is idiomatic modern TypeScript for simple Strategy cases.
 */
export type ChargeFn = (order: Order) => Promise<PaymentResult>;

/** Factory that returns a ChargeFn configured for crypto payments */
export function makeCryptoCharger(walletAddress: string): ChargeFn {
  const feeRate = 0.01; // 1% on-chain fee

  return async (order: Order): Promise<PaymentResult> => {
    console.log(`[Crypto] Sending ${order.amountCents} cents to ${walletAddress}`);
    const fee = Math.round(order.amountCents * feeRate);
    return {
      success: true,
      transactionId: `0x${Math.random().toString(16).slice(2)}`,
      feeApplied: fee,
      netAmountCents: order.amountCents - fee,
    };
  };
}

/**
 * FunctionalPaymentContext — a context that accepts a plain function as its strategy.
 * Demonstrates that the "pattern" doesn't require classes — the key is the indirection.
 */
export class FunctionalPaymentContext {
  constructor(private chargeFn: ChargeFn) {}

  setStrategy(chargeFn: ChargeFn): void {
    this.chargeFn = chargeFn;
  }

  async processPayment(order: Order): Promise<PaymentResult> {
    return this.chargeFn(order);
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Strategy Pattern Demo — Payment Processing');
  console.log('═══════════════════════════════════════════════════════');

  const order: Order = {
    id: 'order-2024-001',
    amountCents: 99900, // TWD 999
    currency: 'TWD',
    customerId: 'cust-42',
  };

  // ── OOP Variant ──────────────────────────────────────────────────────────

  // 1. Start with Credit Card
  const context = new PaymentContext(
    new CreditCardStrategy('sk_live_abc123xyz', 30)
  );
  await context.processPayment(order);

  // 2. Swap to LINE Pay at runtime (user changes payment method)
  context.setStrategy(new LinePayStrategy('channel-001', 'secret-xyz'));
  await context.processPayment(order);

  // 3. Swap to Apple Pay — zero fees
  context.setStrategy(new ApplePayStrategy('merchant.com.myshop'));
  await context.processPayment(order);

  // 4. Try a too-small charge with Credit Card — demonstrates error handling
  context.setStrategy(new CreditCardStrategy('sk_live_abc123xyz', 30));
  await context.processPayment({ ...order, amountCents: 10 });

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant ──────────────────────────────────');
  const cryptoCharge = makeCryptoCharger('0xABCDEF1234567890');
  const fnContext = new FunctionalPaymentContext(cryptoCharge);
  const fnResult = await fnContext.processPayment(order);
  console.log(`[Functional] Result: ${JSON.stringify(fnResult, null, 2)}`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: PaymentContext code never changed.');
  console.log('  Each new payment method is just a new class/function.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
