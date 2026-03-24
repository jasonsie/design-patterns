/**
 * Mediator Pattern — Checkout Page Coordinator
 *
 * Intent (GoF): Define an object that encapsulates how a set of objects interact.
 * Mediator promotes loose coupling by keeping objects from referring to each
 * other explicitly, and it lets you vary their interaction independently.
 *
 * Participants:
 *   - CheckoutMediator          : Mediator interface
 *   - ConcreteCheckoutMediator  : ConcreteMediator — knows all components,
 *                                 owns the coordination logic
 *   - Component                 : abstract Colleague — holds a mediator reference
 *   - CartSummary, CouponInput,
 *     AddressForm, PaymentForm,
 *     OrderSummary, SubmitButton : ConcreteColleague classes
 *
 * vs Observer:
 *   Observer is DECENTRALIZED — each observer reacts independently.
 *   Mediator is CENTRALIZED  — all coordination logic lives in one place.
 */

// ─── Mediator Interface ───────────────────────────────────────────────────────

/**
 * CheckoutMediator — the Mediator interface.
 *
 * Components call `notify()` whenever something significant happens.
 * The mediator decides what (if anything) to do in response, and which
 * other components to inform. Components never talk to each other directly.
 */
export interface CheckoutMediator {
  /**
   * Called by a component to report an event.
   * @param sender  - the component raising the event
   * @param event   - a descriptive event name (e.g. 'coupon:applied')
   * @param data    - optional payload specific to the event
   */
  notify(sender: Component, event: string, data?: unknown): void;
}

// ─── Abstract Colleague ───────────────────────────────────────────────────────

/**
 * Component — abstract Colleague.
 *
 * Base class for all checkout page components. Holds a reference to the
 * mediator and delegates all cross-component communication to it.
 * Components are intentionally dumb: they know how to update their own UI
 * state, but they never touch another component directly.
 */
export abstract class Component {
  protected mediator: CheckoutMediator | null = null;

  /** Inject or replace the mediator (called by ConcreteCheckoutMediator). */
  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  /**
   * Receive an inbound event from the mediator.
   * Each component decides how it reacts to events it cares about.
   */
  abstract receive(event: string, data?: unknown): void;

  /** Human-readable name for logging. */
  abstract readonly componentName: string;
}

// ─── Concrete Colleagues ──────────────────────────────────────────────────────

/** Represents a line item in the cart with its price. */
export interface CartItem {
  readonly name: string;
  readonly priceCents: number;
}

/**
 * CartSummary — ConcreteColleague.
 *
 * Displays the list of items and the running total.
 * When a coupon is applied, the mediator tells CartSummary to recalculate.
 * When an item is added/removed, CartSummary notifies the mediator.
 */
export class CartSummary extends Component {
  readonly componentName = 'CartSummary';

  private items: CartItem[] = [];
  private discountCents = 0;
  private _totalCents = 0;

  /** Add an item to the cart and notify the mediator. */
  addItem(item: CartItem): void {
    this.items.push(item);
    this._totalCents = this.calculateTotal();
    console.log(`[${this.componentName}] Added "${item.name}" — subtotal: ${this.formatCents(this._totalCents)}`);
    this.mediator?.notify(this, 'cart:updated', { totalCents: this._totalCents });
  }

  get totalCents(): number { return this._totalCents; }
  get itemCount(): number  { return this.items.length; }

  receive(event: string, data?: unknown): void {
    if (event === 'coupon:applied') {
      const { discountCents } = data as { discountCents: number };
      this.discountCents = discountCents;
      this._totalCents = this.calculateTotal();
      console.log(`[${this.componentName}] Coupon applied — discount: ${this.formatCents(discountCents)}, new total: ${this.formatCents(this._totalCents)}`);
    }
  }

  private calculateTotal(): number {
    const subtotal = this.items.reduce((sum, item) => sum + item.priceCents, 0);
    return Math.max(0, subtotal - this.discountCents);
  }

  private formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}

/**
 * CouponInput — ConcreteColleague.
 *
 * Accepts a coupon code, validates it, and notifies the mediator.
 * Does NOT update CartSummary or SubmitButton directly — that's the mediator's job.
 */
export class CouponInput extends Component {
  readonly componentName = 'CouponInput';

  /** Simple in-memory coupon database for the demo. */
  private readonly validCoupons: Record<string, number> = {
    'SAVE10':  1000,  // $10.00 off
    'HALF50':  5000,  // $50.00 off
    'FREESHIP': 500,  // $5.00 off
  };

  private _appliedCode: string | null = null;
  private _discountCents = 0;

  get appliedCode(): string | null  { return this._appliedCode; }
  get discountCents(): number       { return this._discountCents; }

  /**
   * Attempt to apply a coupon code.
   * Notifies the mediator with the result regardless of validity.
   */
  applyCode(code: string): void {
    const upperCode = code.toUpperCase().trim();
    const discount  = this.validCoupons[upperCode];

    if (discount !== undefined) {
      this._appliedCode  = upperCode;
      this._discountCents = discount;
      console.log(`[${this.componentName}] Code "${upperCode}" valid — discount: $${(discount / 100).toFixed(2)}`);
      this.mediator?.notify(this, 'coupon:applied', { code: upperCode, discountCents: discount });
    } else {
      console.log(`[${this.componentName}] Code "${code}" is invalid.`);
      this.mediator?.notify(this, 'coupon:invalid', { code });
    }
  }

  receive(_event: string, _data?: unknown): void {
    // CouponInput has no inbound reactions in this scenario
  }
}

/**
 * AddressForm — ConcreteColleague.
 *
 * Collects the shipping address. Notifies the mediator when all required
 * fields are filled in, which may enable the SubmitButton.
 */
export class AddressForm extends Component {
  readonly componentName = 'AddressForm';

  private _street = '';
  private _city   = '';
  private _zip    = '';
  private _filled = false;

  get isFilled(): boolean   { return this._filled; }
  get street(): string      { return this._street; }
  get city(): string        { return this._city; }
  get zip(): string         { return this._zip; }

  /**
   * Fill in the address fields.
   * Notifies the mediator when the address is complete.
   */
  fillAddress(street: string, city: string, zip: string): void {
    this._street = street;
    this._city   = city;
    this._zip    = zip;
    this._filled = Boolean(street && city && zip);

    if (this._filled) {
      console.log(`[${this.componentName}] Address complete: ${street}, ${city} ${zip}`);
      this.mediator?.notify(this, 'address:filled', { street, city, zip });
    }
  }

  receive(_event: string, _data?: unknown): void {
    // AddressForm has no inbound reactions in this scenario
  }
}

/**
 * PaymentForm — ConcreteColleague.
 *
 * Lets the user select a payment method. Notifies the mediator when a
 * method is chosen, so OrderSummary can update the payment display.
 */
export class PaymentForm extends Component {
  readonly componentName = 'PaymentForm';

  private _selectedMethod: string | null = null;

  get selectedMethod(): string | null { return this._selectedMethod; }
  get isSelected(): boolean { return this._selectedMethod !== null; }

  /** Select a payment method (e.g., 'credit-card', 'paypal', 'apple-pay'). */
  selectMethod(method: string): void {
    this._selectedMethod = method;
    console.log(`[${this.componentName}] Payment method selected: ${method}`);
    this.mediator?.notify(this, 'payment:selected', { method });
  }

  receive(_event: string, _data?: unknown): void {
    // PaymentForm has no inbound reactions in this scenario
  }
}

/**
 * OrderSummary — ConcreteColleague.
 *
 * Displays the final breakdown: items, discounts, shipping, payment method.
 * Updates when the cart changes or payment method is selected.
 */
export class OrderSummary extends Component {
  readonly componentName = 'OrderSummary';

  private _totalCents     = 0;
  private _paymentMethod  = 'Not selected';
  private _discountCents  = 0;

  get totalCents(): number     { return this._totalCents; }
  get paymentMethod(): string  { return this._paymentMethod; }
  get discountCents(): number  { return this._discountCents; }

  receive(event: string, data?: unknown): void {
    if (event === 'cart:updated') {
      const { totalCents } = data as { totalCents: number };
      this._totalCents = totalCents;
      console.log(`[${this.componentName}] Cart total updated: $${(totalCents / 100).toFixed(2)}`);
    }
    if (event === 'payment:selected') {
      const { method } = data as { method: string };
      this._paymentMethod = method;
      console.log(`[${this.componentName}] Payment method updated: ${method}`);
    }
    if (event === 'coupon:applied') {
      const { discountCents } = data as { discountCents: number };
      this._discountCents = discountCents;
      console.log(`[${this.componentName}] Discount updated: $${(discountCents / 100).toFixed(2)}`);
    }
  }
}

/**
 * SubmitButton — ConcreteColleague.
 *
 * Only becomes enabled when address AND payment are both provided.
 * Listens for these conditions via the mediator.
 */
export class SubmitButton extends Component {
  readonly componentName = 'SubmitButton';

  private _addressFilled   = false;
  private _paymentSelected = false;
  private _enabled         = false;

  get isEnabled(): boolean { return this._enabled; }

  receive(event: string, _data?: unknown): void {
    if (event === 'address:filled') {
      this._addressFilled = true;
    }
    if (event === 'payment:selected') {
      this._paymentSelected = true;
    }
    if (event === 'address:filled' || event === 'payment:selected') {
      const wasEnabled = this._enabled;
      this._enabled = this._addressFilled && this._paymentSelected;
      if (this._enabled !== wasEnabled) {
        console.log(`[${this.componentName}] ${this._enabled ? 'ENABLED ✓' : 'Disabled'}`);
      }
    }
  }

  /** Simulate the user clicking the submit button. */
  submit(): string {
    if (!this._enabled) {
      console.log(`[${this.componentName}] Cannot submit — button is disabled.`);
      return 'BLOCKED';
    }
    console.log(`[${this.componentName}] Order submitted!`);
    return 'SUBMITTED';
  }
}

// ─── Concrete Mediator ────────────────────────────────────────────────────────

/**
 * ConcreteCheckoutMediator — the ConcreteMediator.
 *
 * Knows all components and owns all coordination logic.
 * When a component fires an event, the mediator decides which other
 * components should be updated and calls `receive()` on each of them.
 *
 * This is the key difference from Observer:
 *   - Observer: each subscriber handles its own reaction
 *   - Mediator: ONE class handles ALL reactions centrally
 *
 * Adding or changing coordination logic means editing THIS class only —
 * not scattering changes across six component files.
 */
export class ConcreteCheckoutMediator implements CheckoutMediator {
  constructor(
    private readonly cart:    CartSummary,
    private readonly coupon:  CouponInput,
    private readonly address: AddressForm,
    private readonly payment: PaymentForm,
    private readonly summary: OrderSummary,
    private readonly submit:  SubmitButton,
  ) {
    // Register this mediator with every component
    [cart, coupon, address, payment, summary, submit].forEach((c) =>
      c.setMediator(this),
    );
  }

  notify(sender: Component, event: string, data?: unknown): void {
    console.log(`\n[Mediator] ← "${event}" from ${sender.componentName}`);

    switch (event) {
      case 'cart:updated':
        // Cart changed → update the order summary display
        this.summary.receive(event, data);
        break;

      case 'coupon:applied':
        // Coupon applied → CartSummary recalculates total, OrderSummary shows discount
        this.cart.receive(event, data);
        this.summary.receive(event, data);
        // After cart recalculates, push the updated total to OrderSummary
        this.summary.receive('cart:updated', { totalCents: this.cart.totalCents });
        break;

      case 'coupon:invalid':
        // Nothing to propagate — components don't need to react to invalid codes
        console.log(`[Mediator] Invalid coupon — no component updates needed.`);
        break;

      case 'address:filled':
        // Address complete → SubmitButton checks if it can be enabled
        this.submit.receive(event, data);
        break;

      case 'payment:selected':
        // Payment chosen → OrderSummary shows method, SubmitButton checks readiness
        this.summary.receive(event, data);
        this.submit.receive(event, data);
        break;

      default:
        console.log(`[Mediator] Unhandled event: "${event}"`);
    }
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/** A typed event map for the functional event bus. */
export type EventMap = Record<string, unknown>;

/** Handler function signature for a typed event bus. */
export type EventHandler<T = unknown> = (data: T) => void;

/**
 * createEventBus — Functional Mediator.
 *
 * A typed publish/subscribe event bus expressed as a closure.
 * This is the functional equivalent of the Mediator pattern:
 * instead of a class that knows all components, we have a central
 * channel through which any emitter and any listener can communicate
 * without knowing about each other.
 *
 * Difference from the OOP mediator:
 *   OOP: the mediator knows the components and routes events imperatively.
 *   Functional: components subscribe themselves; the bus is a dumb router.
 *   Both centralise the communication channel; the functional variant
 *   distributes the coordination logic back to the subscribers.
 *
 * @example
 * const bus = createEventBus<{ 'coupon:applied': { discountCents: number } }>();
 * bus.on('coupon:applied', ({ discountCents }) => { ... });
 * bus.emit('coupon:applied', { discountCents: 1000 });
 */
export function createEventBus<Events extends EventMap>(): {
  emit<K extends keyof Events>(event: K, data: Events[K]): void;
  on<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void;
  off<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void;
  listenerCount<K extends keyof Events>(event: K): number;
} {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handlers = new Map<keyof Events, Set<EventHandler<any>>>();

  function on<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event)!.add(handler);
  }

  function off<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void {
    handlers.get(event)?.delete(handler);
  }

  function emit<K extends keyof Events>(event: K, data: Events[K]): void {
    handlers.get(event)?.forEach((h) => h(data));
  }

  function listenerCount<K extends keyof Events>(event: K): number {
    return handlers.get(event)?.size ?? 0;
  }

  return { emit, on, off, listenerCount };
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Mediator Pattern Demo — Checkout Page Coordinator');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant ──────────────────────────────────────────────────────────

  const cart    = new CartSummary();
  const coupon  = new CouponInput();
  const address = new AddressForm();
  const payment = new PaymentForm();
  const summary = new OrderSummary();
  const submit  = new SubmitButton();

  // The mediator wires everything together
  const _mediator = new ConcreteCheckoutMediator(cart, coupon, address, payment, summary, submit);

  console.log('\n── Step 1: Add items to cart ────────────────────────────');
  cart.addItem({ name: 'TypeScript Handbook',  priceCents: 2999 });
  cart.addItem({ name: 'Clean Code (book)',    priceCents: 3499 });
  cart.addItem({ name: 'Mechanical Keyboard',  priceCents: 15000 });

  console.log('\n── Step 2: Attempt an invalid coupon ───────────────────');
  coupon.applyCode('BOGUS99');

  console.log('\n── Step 3: Apply a valid coupon ────────────────────────');
  coupon.applyCode('SAVE10');

  console.log('\n── Step 4: Try submitting early (should be blocked) ────');
  submit.submit();

  console.log('\n── Step 5: Fill in the address ─────────────────────────');
  address.fillAddress('123 Main St', 'Taipei', '10001');

  console.log('\n── Step 6: Try submitting again (still no payment) ─────');
  submit.submit();

  console.log('\n── Step 7: Select a payment method ─────────────────────');
  payment.selectMethod('credit-card');

  console.log('\n── Step 8: Submit the order (now enabled) ──────────────');
  const outcome = submit.submit();
  console.log(`\nOutcome: ${outcome}`);

  console.log('\n── Final Order Summary ──────────────────────────────────');
  console.log(`  Total      : $${(summary.totalCents / 100).toFixed(2)}`);
  console.log(`  Discount   : $${(summary.discountCents / 100).toFixed(2)}`);
  console.log(`  Payment    : ${summary.paymentMethod}`);

  // ── Functional Variant ───────────────────────────────────────────────────

  type CheckoutEvents = {
    'cart:updated':    { totalCents: number };
    'coupon:applied':  { code: string; discountCents: number };
    'address:filled':  { street: string };
    'payment:selected':{ method: string };
  };

  console.log('\n── Functional Variant (createEventBus) ─────────────────');

  const bus = createEventBus<CheckoutEvents>();

  let total = 0;

  bus.on('cart:updated', ({ totalCents }) => {
    total = totalCents;
    console.log(`[FnSummary] Cart total: $${(totalCents / 100).toFixed(2)}`);
  });

  bus.on('coupon:applied', ({ code, discountCents }) => {
    console.log(`[FnSummary] Coupon ${code} applied: -$${(discountCents / 100).toFixed(2)}`);
    total = Math.max(0, total - discountCents);
    console.log(`[FnSummary] New total: $${(total / 100).toFixed(2)}`);
  });

  bus.on('payment:selected', ({ method }) => {
    console.log(`[FnSubmit] Payment selected: ${method} — button may now enable`);
  });

  bus.emit('cart:updated', { totalCents: 21498 });
  bus.emit('coupon:applied', { code: 'SAVE10', discountCents: 1000 });
  bus.emit('payment:selected', { method: 'apple-pay' });

  console.log(`\n[Functional] Listeners for 'cart:updated': ${bus.listenerCount('cart:updated')}`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: No component ever called another component.');
  console.log('  All coordination logic lives in ConcreteCheckoutMediator.notify().');
  console.log('  Adding a new component = one new class + a few lines in the mediator.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
