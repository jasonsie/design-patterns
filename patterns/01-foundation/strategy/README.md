# Strategy

## Design Scenario (設計情境)

> **EN**: Your e-commerce platform needs to support multiple payment methods (credit card, LINE Pay, Apple Pay). Each has different APIs, fee structures, and error handling. How would you design the payment processing system so adding a new payment method never requires modifying the checkout flow?
> **中文**: 你的電商平台需要支援多種付款方式（信用卡、LINE Pay、Apple Pay）。每種方式有不同的 API、手續費結構和錯誤處理。你如何設計付款處理系統，使得新增付款方式不需要修改結帳流程？

---

## [R] Requirements Exploration

### Core Problem

Every e-commerce checkout flow has a stable core: collect order details, process payment, confirm or handle failure. What varies enormously is *how* the payment is processed. A credit card charge flows through a PCI-compliant gateway with CVV validation. LINE Pay redirects through OAuth and webhooks. Apple Pay uses device-side biometric authorization. If you model these differences with `if/switch` statements inside the checkout service, the service grows with every new payment provider — and every modification risks breaking the providers already working.

The deeper issue is the Open/Closed Principle at runtime: the checkout algorithm should be *closed* to modification when a new payment provider ships, but *open* for extension by injecting a new implementation. Strategy achieves this by separating "what the checkout does uniformly" (validate cart, charge, confirm) from "how charging is performed" (which varies per provider). Each payment algorithm is an encapsulated, interchangeable object — and the checkout context never needs to know which one it holds.

### When to Use This Pattern
- You have a family of algorithms (or behaviors) that differ only in their implementation, not in how clients use them
- You need to swap algorithms at runtime based on user choice, configuration, or context
- You want to eliminate conditional logic (`if provider === 'credit_card'`) that grows with each new variant
- Multiple classes differ only in their behavior — Strategy lets you extract that behavior into a class hierarchy
- You need to test algorithms in isolation, independently of the context that uses them

### When NOT to Use It
- You only have one algorithm today and no concrete plans for more — don't abstract preemptively
- The "algorithms" share no common interface and the abstraction would be forced or artificial
- TypeScript's union types and discriminated unions cleanly model a small, closed set of variants (2-3) — a full Strategy hierarchy is overkill
- Performance is critical and the virtual dispatch overhead (rare, but real) of polymorphism is measurable

---

## [A] Architecture

### Classification
- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Encapsulate what varies — isolate the parts of a program that change frequently behind a stable interface, enabling safe substitution at runtime

### Structure

```
┌──────────────────────────────────┐
│           PaymentContext         │
│──────────────────────────────────│
│ - strategy: PaymentStrategy      │
│──────────────────────────────────│
│ + setStrategy(s: PaymentStrategy)│
│ + processPayment(amount): Result │
└─────────────┬────────────────────┘
              │ uses (composition)
              ▼
    ┌─────────────────────┐
    │   <<interface>>     │
    │   PaymentStrategy   │
    │─────────────────────│
    │ + charge(           │
    │     amount: number, │
    │     order: Order    │
    │   ): PaymentResult  │
    │ + getFeeRate(): num  │
    └──────────┬──────────┘
               △ implements
     ┌─────────┼──────────────┐
     │         │              │
     ▼         ▼              ▼
CreditCard  LinePay      ApplePay
Strategy    Strategy     Strategy
```

### Participants
| Role | Description |
|------|-------------|
| `PaymentContext` | Maintains a reference to a `PaymentStrategy`. Delegates the `charge()` call to whichever strategy is currently set. Client code talks only to the Context. |
| `PaymentStrategy` | The interface (or abstract class) that every concrete payment algorithm must implement. Defines the contract the Context depends on. |
| `CreditCardStrategy` | Concrete algorithm: charges via a card gateway, applies percentage + fixed fee, handles CVV/expiry errors. |
| `LinePayStrategy` | Concrete algorithm: initiates LINE Pay OAuth flow, handles webhook-based confirmation, applies cashback promotions. |
| `ApplePayStrategy` | Concrete algorithm: uses device-side biometric authorization, charges via Apple's payment sheet, applies no platform fee. |

### Collaborations

At runtime the sequence is:

1. Client (checkout controller) determines *which* payment method the user selected.
2. Client instantiates the matching `ConcreteStrategy` and passes it to `PaymentContext` (via constructor or `setStrategy()`).
3. Client calls `context.processPayment(amount, order)`.
4. `PaymentContext.processPayment()` delegates to `this.strategy.charge(amount, order)` — the Context has no knowledge of which concrete strategy is executing.
5. The concrete strategy executes its algorithm and returns a `PaymentResult`.
6. Context performs any post-processing (logging, receipt generation) using the result — still without knowing the strategy type.

The key: the Context and the ConcreteStrategies are decoupled through the Strategy interface. Swapping strategies doesn't change the Context at all.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The order of money: never use float for currency amounts in production.
// Use integer cents/pence or a Money value object.
interface Order {
  readonly id: string;
  readonly amountCents: number;   // amount in smallest currency unit (e.g., TWD cents)
  readonly currency: string;
  readonly customerId: string;
}

interface PaymentResult {
  readonly success: boolean;
  readonly transactionId?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly feeApplied: number;    // fee in cents
  readonly netAmountCents: number; // amount after fee
}

// The Strategy interface — the contract the Context depends on
interface PaymentStrategy {
  /** Execute the payment and return a result */
  charge(order: Order): Promise<PaymentResult>;
  /** Return the fee rate as a decimal (e.g., 0.025 for 2.5%) */
  getFeeRate(): number;
  /** Human-readable name for logging/receipts */
  readonly providerName: string;
}
```

### Type Relationships

- `PaymentStrategy` is the **interface** (the contract): defines `charge()`, `getFeeRate()`, `providerName`
- `CreditCardStrategy`, `LinePayStrategy`, `ApplePayStrategy` **implement** `PaymentStrategy`
- `PaymentContext` **composes** a `PaymentStrategy` — it holds a reference via the interface type, never a concrete class
- `Order` and `PaymentResult` are **value objects** — immutable data carriers with no behavior

---

## [I] Interface Definition

### Public API

```typescript
// 1. Construct the context with a default strategy
const context = new PaymentContext(new CreditCardStrategy());

// 2. Switch strategy at runtime (e.g., user selects LINE Pay at checkout)
context.setStrategy(new LinePayStrategy());

// 3. Process — context doesn't know or care which strategy it holds
const result = await context.processPayment({
  id: 'order-42',
  amountCents: 99900,
  currency: 'TWD',
  customerId: 'cust-007',
});

if (result.success) {
  console.log(`Paid via ${result.transactionId}, fee: ${result.feeApplied} cents`);
} else {
  console.error(`Payment failed: ${result.errorMessage}`);
}

// 4. Functional variant — strategy is just a function
type ChargeFn = (order: Order) => Promise<PaymentResult>;
const chargeWithApplePay: ChargeFn = makeApplePayCharger({ merchantId: 'merchant.com.shop' });
const result2 = await chargeWithApplePay(order);
```

### Extension Points

To add a new payment method (e.g., crypto):

```typescript
// 1. Implement the PaymentStrategy interface
class CryptoStrategy implements PaymentStrategy {
  readonly providerName = 'Crypto (USDC)';

  getFeeRate(): number {
    return 0.01; // 1% on-chain fee
  }

  async charge(order: Order): Promise<PaymentResult> {
    // Initiate on-chain transfer, await confirmation blocks...
    return { success: true, transactionId: 'tx-0x...', feeApplied: ..., netAmountCents: ... };
  }
}

// 2. Inject it — zero changes to PaymentContext or any other strategy
context.setStrategy(new CryptoStrategy());
```

The Context and all existing strategies remain **untouched**. This is the Open/Closed Principle in action.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Strategy, pp. 315–324):

1. **Families of related algorithms.** Strategy encapsulates a family of algorithms. Inheritance can factor out common functionality. Strategies provide alternatives to subclassing — instead of creating a `SortedList` subclass, you inject a `SortStrategy`.
2. **An alternative to subclassing.** You could subclass `PaymentContext` for each payment type, but that locks the algorithm into the Context at compile-time. Strategy lets it vary at runtime without changing the Context hierarchy.
3. **Strategies eliminate conditional statements.** Each time you'd reach for `if/switch` to select an algorithm, Strategy offers a cleaner structural alternative. The conditional disappears from the Context and is replaced by polymorphic dispatch.
4. **A choice of implementations.** Clients can choose among strategies that offer different trade-offs of time, space, and correctness. They can switch at runtime as those trade-offs change.
5. **Clients must be aware of different Strategies.** The downside: the client must understand how strategies differ and when to use which. This exposes implementation details to the client that wouldn't exist with a simple `if` block. Mitigated by a Strategy factory.
6. **Communication overhead between Strategy and Context.** The Context passes data to the Strategy via parameters. Some strategies might not use all that data — there's potential for wasteful coupling. Mitigation: pass the Context itself to the Strategy if deep access is needed (but watch for tight coupling).
7. **Increased number of objects.** Every strategy is an object. In high-frequency scenarios (sorting millions of tiny lists), the allocation cost adds up. Mitigation: use stateless strategies and share them (Flyweight). In TypeScript, this often means a singleton or module-level constant.

### TypeScript-Specific Considerations

- **Generics**: Parameterize the Strategy on input/output types to make it reusable across domains: `interface Strategy<TInput, TOutput> { execute(input: TInput): TOutput }`. Keeps the pattern type-safe without duplication.
- **Functional variant**: In TypeScript, a Strategy is trivially expressed as a function type. `type ChargeFn = (order: Order) => Promise<PaymentResult>` is a valid Strategy "interface". Closures capture configuration (API keys, rate tables) elegantly. No class boilerplate needed for simple cases.
- **Union types**: For a small, *closed* set of payment types you own, a discriminated union `type PaymentMethod = { kind: 'credit-card'; ... } | { kind: 'line-pay'; ... }` can replace Strategy. Pattern-match with `switch`. But when the set is open (third-party providers extend it), the Strategy interface wins.
- **Readonly interfaces**: Declare `PaymentStrategy` as interface (not abstract class) to keep the contract minimal and allow plain objects (`{ charge: async () => ..., getFeeRate: () => 0.025, providerName: 'Stripe' }`) to satisfy it — useful in tests.

### Real-World Usage in the Wild

- **Node.js `passport.js`**: Each authentication mechanism (JWT, OAuth2, Local, SAML) is a `Strategy` object passed to `passport.use()`. `passport.authenticate('jwt')` selects the strategy at runtime. The app code never changes when adding a new auth method — a textbook Strategy implementation with over 500 concrete strategies published on npm.
- **`Array.prototype.sort()` with comparators**: The comparator function `(a, b) => a - b` *is* a Strategy. You inject a sort algorithm into the `sort()` context. Different comparators produce different orderings — ascending, descending, locale-aware, multi-key — without modifying the array. JavaScript's native sort is a functional Strategy.
- **`zlib` / compression libraries**: Node's `zlib` module exposes `createGzip()`, `createDeflate()`, `createBrotliCompress()` — each returns a Transform stream implementing the same `pipe()`-able interface. Your pipeline code uses them interchangeably. Selecting a compression algorithm at runtime by swapping the stream is Strategy in the Node.js streams model.
- **Webpack / Vite loaders and plugins**: Each file transformer (Babel, TypeScript compiler, CSS modules, SVG inliner) implements a consistent loader interface. The build system is the Context; it delegates file transformation to whichever strategy is configured for a given file extension.
- **Stripe's payment methods**: Stripe's SDK exposes a unified `stripe.paymentIntents.create()` API. Internally, each payment method (card, SEPA, iDEAL, Klarna) is a Strategy that handles authorization differently. The merchant's code never changes — only the `payment_method_types` configuration switches which strategy is engaged.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| State | Similar structure, different intent | Both use a context holding a reference to an interchangeable object. State changes automatically based on *internal* transitions; Strategy is chosen *externally* by the client. State objects often know about each other; Strategy objects don't. |
| Template Method | Alternative | Template Method uses *inheritance* to vary steps — the skeleton is in the base class, steps are overridden in subclasses. Strategy uses *composition* — the whole algorithm is swapped. Prefer Strategy when you need runtime flexibility; Template Method when the overall structure is fixed at compile time. |
| Decorator | Complement | Decorator adds responsibilities to an object without changing its interface. Strategy changes the *guts* of an algorithm while keeping the interface stable. Decorator changes *what an object is*; Strategy changes *how it behaves*. |
| Flyweight | Optimization | Stateless strategies (no instance fields) can be shared across many Contexts using Flyweight. A singleton `CreditCardStrategy` instance serves all checkout contexts simultaneously — reduces allocation overhead at scale. |
| Factory Method | Creation | A Factory Method can select and instantiate the correct ConcreteStrategy based on configuration or context, hiding the selection logic from client code. Combine with Strategy to decouple both creation and execution. |

### Key Design Insights

1. **The interface is the pattern.** The GoF structure — Context holds a Strategy interface, delegates to it — is the complete pattern. Everything else (factories, singletons, generics) is tuning. When in doubt, start with just the interface and two implementations.
2. **Strategy removes conditionals structurally, not accidentally.** Every `switch (paymentMethod)` you eliminate with Strategy stays eliminated even when you add the tenth payment provider. The pattern's value compounds with the number of variants.
3. **Stateless strategies are shareable and testable.** If your strategy objects hold no mutable state (configuration goes in the constructor, not mutated fields), they're inherently thread-safe and can be shared. Tests inject mock strategies trivially — the entire payment stack can be tested without a real payment gateway.
4. **Common mistake — mixing Strategy and State**: If your "strategy" changes itself based on some internal condition, you've drifted into State territory. Strategy objects should be dumb algorithms; they don't decide when to swap themselves out. That decision belongs to the Context or the client.
