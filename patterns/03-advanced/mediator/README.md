# Mediator

## Design Scenario (設計情境)

> **EN**: Your checkout page has 6 UI components (CartSummary, CouponInput, AddressForm, PaymentForm, OrderSummary, SubmitButton) that constantly update each other. Direct coupling creates a spaghetti of event listeners — each component imports and calls others. How do you coordinate all these interactions without tangling the components together?
>
> **中文**: 你的結帳頁面有 6 個 UI 元件（CartSummary、CouponInput、AddressForm、PaymentForm、OrderSummary、SubmitButton），它們不斷地互相更新。直接耦合造成了事件監聽器的混亂——每個元件都匯入並呼叫其他元件。你如何協調所有這些互動，而不把這些元件纏結在一起？

---

## [R] Requirements Exploration

### Core Problem

A checkout page is a coordination problem. When a user applies a coupon, the cart total must recalculate, the order summary must update its discount display, and the submit button must re-evaluate readiness. When a user selects a payment method, the order summary must show the chosen method and the submit button must check if it can now be enabled.

With 6 components, direct coupling means up to 30 possible pair-wise relationships (n × (n-1)). Each component must import and reference several others. Adding a 7th component (e.g., a shipping calculator) means updating *every component it interacts with*. The codebase becomes a web of mutual dependencies — fragile, hard to test, hard to reason about.

The Mediator pattern replaces the web of connections with a star topology. Every component speaks only to the mediator. The mediator knows all components and contains all coordination logic. When a coupon is applied, `CouponInput` fires one event at the mediator; the mediator decides what to update and how. Adding a 7th component means: (a) create the new class, (b) add a few lines to the mediator. No existing components change.

### When to Use This Pattern

- A set of objects communicate in well-defined but complex ways, resulting in many interdependencies
- Reusing a component is difficult because it references and communicates with many other components
- A behavior distributed among several classes should be customizable without lots of subclassing
- You find yourself writing event bus subscriptions that fan out to multiple listeners in unpredictable order

### When NOT to Use It

- Only 2–3 components interact — simple direct method calls are clearer
- Interactions are mostly one-directional — a mediator adds overhead without benefit
- The mediator would grow so large it becomes a "god object" — split it into multiple specialized mediators
- Observer (pub/sub) is sufficient — when components are genuinely decoupled and react independently, a mediator's centralized logic adds unnecessary coupling to the mediator itself

---

## [A] Architecture

### Classification

- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Centralize complex communications — replace a mesh of direct references between N objects with a star topology where every object talks to a single mediator

### Structure

```
                         ┌──────────────────────────────────────┐
                         │      ConcreteCheckoutMediator        │
                         │      (ConcreteMediator)              │
                         │──────────────────────────────────────│
                         │  - cart:    CartSummary              │
                         │  - coupon:  CouponInput              │
                         │  - address: AddressForm              │
                         │  - payment: PaymentForm              │
                         │  - summary: OrderSummary             │
                         │  - submit:  SubmitButton             │
                         │──────────────────────────────────────│
                         │  + notify(sender, event, data): void │
                         └───────────────────────┬──────────────┘
                                                 │ routes events
              ┌──────────────────────────────────┼──────────────────────────────────┐
              │                  │               │               │                  │
              ▼                  ▼               ▼               ▼                  ▼
     ┌──────────────┐  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
     │ CartSummary  │  │ CouponInput  │ │ AddressForm  │ │ PaymentForm  │ │ SubmitButton │
     │              │  │              │ │              │ │              │ │              │
     │ notify(...)  │  │ notify(...)  │ │ notify(...)  │ │ notify(...)  │ │ receive(...) │
     │ receive(...) │  │ receive(...) │ │ receive(...) │ │ receive(...) │ │ submit()     │
     └──────────────┘  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘
           ▲                  ▲               ▲               ▲                  ▲
           └──────────────────┴───────────────┴───────────────┴──────────────────┘
                    All extend Component (abstract Colleague)
                    All hold mediator reference — call notify()
                    NEVER call each other directly
```

### Participants

| Role | Class | Description |
|------|-------|-------------|
| Mediator | `CheckoutMediator` | Interface declaring `notify(sender, event, data)` |
| ConcreteMediator | `ConcreteCheckoutMediator` | Knows all colleagues; contains all routing/coordination logic in `notify()` |
| Colleague (abstract) | `Component` | Base class holding a mediator reference; defines `receive()` and `setMediator()` |
| ConcreteColleagues | `CartSummary`, `CouponInput`, `AddressForm`, `PaymentForm`, `OrderSummary`, `SubmitButton` | Each component notifies the mediator on outbound events; reacts to inbound `receive()` calls |

### Collaborations

1. A user action triggers a component method (e.g., `coupon.applyCode('SAVE10')`).
2. The component validates/processes locally, then calls `this.mediator.notify(this, 'coupon:applied', { ... })`.
3. The mediator's `notify()` examines the event and routes it: calls `cart.receive('coupon:applied', ...)` and `summary.receive('coupon:applied', ...)`.
4. Each receiving component updates its own state.
5. No component ever held a reference to another component — all communication flows through the mediator.

---

## [D] Data Model

### Event Taxonomy

```
Event name          Sender          Receivers            Effect
─────────────────────────────────────────────────────────────────────────────
'cart:updated'      CartSummary   → OrderSummary         Shows new total
'coupon:applied'    CouponInput   → CartSummary          Recalculates total
                                 → OrderSummary          Shows discount
'coupon:invalid'    CouponInput   → (none)               Logged only
'address:filled'    AddressForm   → SubmitButton         Checks readiness
'payment:selected'  PaymentForm   → OrderSummary         Shows method
                                 → SubmitButton          Checks readiness
```

### Core Interfaces (TypeScript)

```typescript
// The mediator contract — components only see this interface
interface CheckoutMediator {
  notify(sender: Component, event: string, data?: unknown): void;
}

// Abstract Colleague — all components extend this
abstract class Component {
  protected mediator: CheckoutMediator | null;
  setMediator(m: CheckoutMediator): void;
  abstract receive(event: string, data?: unknown): void;
  abstract readonly componentName: string;
}
```

---

## [I] Interface Definition

### Public API

```typescript
// 1. Instantiate components (no cross-references between them)
const cart    = new CartSummary();
const coupon  = new CouponInput();
const address = new AddressForm();
const payment = new PaymentForm();
const summary = new OrderSummary();
const submit  = new SubmitButton();

// 2. Wire everything through the mediator
//    ConcreteCheckoutMediator calls setMediator() on each component in its constructor
const mediator = new ConcreteCheckoutMediator(cart, coupon, address, payment, summary, submit);

// 3. Interact with components — they talk to the mediator, not each other
cart.addItem({ name: 'Book', priceCents: 2999 });
coupon.applyCode('SAVE10');
address.fillAddress('1 Main St', 'NYC', '10001');
payment.selectMethod('credit-card');

// 4. Submit — only works when address AND payment are provided
const result = submit.submit(); // 'SUBMITTED' or 'BLOCKED'

// 5. Functional variant — event bus
type Events = {
  'cart:updated':   { totalCents: number };
  'order:placed':   { orderId: string };
};
const bus = createEventBus<Events>();
bus.on('cart:updated', ({ totalCents }) => { /* react */ });
bus.emit('cart:updated', { totalCents: 5000 });
bus.off('cart:updated', handler); // clean up
```

### Extension Points

To add a new component (e.g., `ShippingCalculator`):

```typescript
// 1. Create the component — extend Component, implement receive()
class ShippingCalculator extends Component {
  readonly componentName = 'ShippingCalculator';
  private _shippingCents = 0;

  receive(event: string, data?: unknown): void {
    if (event === 'address:filled') {
      // Calculate shipping based on address
      this._shippingCents = 500; // $5.00 flat rate
      this.mediator?.notify(this, 'shipping:calculated', { shippingCents: this._shippingCents });
    }
  }
}

// 2. Add to the mediator constructor
// 3. Add a case in mediator.notify() for 'shipping:calculated'
// Zero changes to any existing component class
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Mediator, pp. 278–285):

1. **It limits subclassing.** A mediator localizes behavior that otherwise would be distributed among many objects. Changing that behavior only requires subclassing the mediator, not changing every colleague.
2. **It decouples colleagues.** The Mediator promotes loose coupling between colleagues. You can vary and reuse colleagues and mediators independently. A `CartSummary` that only knows about `CheckoutMediator` can be reused in any checkout page with a different mediator.
3. **It simplifies object protocols.** Replace many-to-many interactions with one-to-many interactions between the mediator and its colleagues. The one-to-many relationships are easier to understand, maintain, and extend.
4. **It abstracts how objects cooperate.** Making mediation an independent concept and encapsulating it in an object lets you focus on how objects interact apart from their individual behavior.
5. **It centralizes control.** The Mediator pattern trades complexity of interaction for complexity within the mediator. A mediator can become so large and complex that it is difficult to maintain. This is the main risk — a mediator that knows too much becomes a "god object."

### Mediator vs Observer

This distinction is worth being precise about:

```
Observer (decentralized):
  EventEmitter fires 'coupon:applied'
  CartSummary subscriber: recalculates total
  OrderSummary subscriber: updates discount display
  SubmitButton subscriber: checks readiness
  ← Each subscriber independently decides what to do

Mediator (centralized):
  CouponInput.applyCode() → mediator.notify(this, 'coupon:applied', ...)
  Mediator.notify(): {
    cart.receive('coupon:applied', ...)    // mediator decides who reacts
    summary.receive('coupon:applied', ...) // and in what order
    summary.receive('cart:updated', ...)   // and with what follow-up
  }
  ← All coordination logic in ONE place
```

Use Observer when components are genuinely independent and self-contained.
Use Mediator when the coordination itself is the complex part and you want to isolate it.

### TypeScript-Specific Considerations

- **Event string typing**: The event names (`'coupon:applied'`) are stringly typed in the OOP variant. Add a `const Events = { CouponApplied: 'coupon:applied' } as const` or a discriminated union to gain compile-time safety.
- **Generic mediator**: For reuse, parameterize: `interface Mediator<TEvent extends string> { notify(sender: Colleague, event: TEvent, data?: unknown): void }`. This prevents typos in event names.
- **Functional event bus typing**: `createEventBus<Events extends Record<string, unknown>>()` gives full type inference — `bus.on('cart:updated', ({ totalCents }) => ...)` infers `totalCents: number` from the event map.
- **Circular reference risk**: The mediator holds references to all components; each component holds a reference to the mediator. This is expected and fine in this pattern, but be aware for serialization scenarios.

### Real-World Usage in the Wild

- **jQuery UI Dialog / Widget**: The jQuery UI widget factory implements Mediator internally. The dialog widget coordinates its header, body, footer, and overlay through internal event routing rather than direct method calls between sub-widgets.
- **Redux store**: The Redux store is a centralized mediator. Components dispatch actions (events); the store routes them to reducers (colleagues) and notifies subscribed views. No view directly calls another view.
- **Airbus A380 flight management system**: The cockpit's Flight Management System (FMS) is a textbook Mediator. The autopilot, autothrottle, navigation system, and display units never communicate directly — all coordination flows through the FMS computer.
- **Chat rooms (the GoF canonical example)**: A chat room is the mediator. Users send messages to the room; the room delivers them to other users. Users don't hold references to each other — they only know the room.
- **Node.js `EventEmitter`**: The `EventEmitter` class is the functional variant: a central event bus through which emitters and listeners communicate. Express middleware chains use it for request/response coordination without direct coupling between middlewares.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Observer | Contrast | Both manage communication between objects. Observer distributes communication — each observer reacts independently. Mediator centralizes it — one object owns all routing logic. Choose based on whether the coordination itself needs to be isolated. |
| Facade | Contrast | Facade provides a simplified interface to a subsystem. Mediator coordinates equals — the colleagues. Facade introduces a unidirectional dependency (client → facade → subsystem); Mediator introduces a bidirectional one (mediator ↔ colleagues). |
| Command | Complement | Commands encapsulate requests; a Mediator can use Commands to implement event routing. Each event becomes a Command object, enabling undo/redo and queuing. |
| State | Complement | A Mediator can use a State machine to decide how to route events in different checkout phases (browsing → addressing → payment → confirming). |
| Flyweight | Optimization | If many Colleague instances are created, they can share state via Flyweight. Rare in UI Mediator scenarios but applies in game engines with many entity mediators. |

### Key Design Insights

1. **The mediator is the architecture.** When you look at `ConcreteCheckoutMediator.notify()`, you see the entire business logic of how the checkout page coordinates — in one place, in one method, legibly. This is the pattern's main gift.
2. **Colleagues should be ignorant of each other.** If a colleague class imports another colleague class, the pattern is broken. The compile-time dependency graph should be: every colleague depends on the mediator interface; only the mediator depends on the concrete colleague classes.
3. **The god-object antipattern is the main risk.** If the mediator's `notify()` method grows to 500 lines handling 30 events, it has become a god object. Mitigate by: splitting into multiple specialized mediators, extracting event handlers into strategy objects, or using the functional event bus variant where coordination logic is distributed back to subscribers.
4. **Test the mediator directly.** Since all coordination lives in the mediator, unit-testing it with mock colleagues covers the most critical business logic. Testing individual components is easy too — inject a spy mediator and verify what events are emitted and when.
