import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ConcreteCheckoutMediator,
  CartSummary,
  CouponInput,
  AddressForm,
  PaymentForm,
  OrderSummary,
  SubmitButton,
  Component,
  createEventBus,
  type CheckoutMediator,
} from './mediator.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCheckout(): {
  cart:     CartSummary;
  coupon:   CouponInput;
  address:  AddressForm;
  payment:  PaymentForm;
  summary:  OrderSummary;
  submit:   SubmitButton;
  mediator: ConcreteCheckoutMediator;
} {
  const cart    = new CartSummary();
  const coupon  = new CouponInput();
  const address = new AddressForm();
  const payment = new PaymentForm();
  const summary = new OrderSummary();
  const submit  = new SubmitButton();
  const mediator = new ConcreteCheckoutMediator(cart, coupon, address, payment, summary, submit);

  return { cart, coupon, address, payment, summary, submit, mediator };
}

// ─── Test 1: Coupon Coordination ──────────────────────────────────────────────

describe('Mediator: coupon coordination', () => {
  it('applying a valid coupon updates CartSummary total via mediator', () => {
    const { cart, coupon } = buildCheckout();

    cart.addItem({ name: 'Widget', priceCents: 5000 });
    expect(cart.totalCents).toBe(5000);

    coupon.applyCode('SAVE10'); // $10.00 off

    expect(cart.totalCents).toBe(4000);
  });

  it('applying a valid coupon updates OrderSummary discount via mediator', () => {
    const { cart, coupon, summary } = buildCheckout();

    cart.addItem({ name: 'Widget', priceCents: 5000 });
    coupon.applyCode('SAVE10');

    expect(summary.discountCents).toBe(1000);
  });

  it('OrderSummary total reflects cart total after coupon is applied', () => {
    const { cart, coupon, summary } = buildCheckout();

    cart.addItem({ name: 'A', priceCents: 3000 });
    cart.addItem({ name: 'B', priceCents: 2000 }); // subtotal: 5000

    coupon.applyCode('SAVE10'); // -$10

    // summary.totalCents is pushed by mediator after cart recalculates
    expect(summary.totalCents).toBe(4000);
  });

  it('invalid coupon does not change CartSummary or OrderSummary', () => {
    const { cart, coupon, summary } = buildCheckout();

    cart.addItem({ name: 'Widget', priceCents: 5000 });
    const totalBefore = cart.totalCents;
    const discountBefore = summary.discountCents;

    coupon.applyCode('BOGUS_CODE');

    expect(cart.totalCents).toBe(totalBefore);
    expect(summary.discountCents).toBe(discountBefore);
  });
});

// ─── Test 2: SubmitButton Gating ──────────────────────────────────────────────

describe('Mediator: SubmitButton gating logic', () => {
  it('SubmitButton starts disabled', () => {
    const { submit } = buildCheckout();
    expect(submit.isEnabled).toBe(false);
  });

  it('SubmitButton remains disabled after only address is filled', () => {
    const { address, submit } = buildCheckout();

    address.fillAddress('1 Main St', 'NYC', '10001');

    expect(submit.isEnabled).toBe(false);
  });

  it('SubmitButton remains disabled after only payment is selected', () => {
    const { payment, submit } = buildCheckout();

    payment.selectMethod('paypal');

    expect(submit.isEnabled).toBe(false);
  });

  it('SubmitButton is enabled once BOTH address and payment are provided', () => {
    const { address, payment, submit } = buildCheckout();

    address.fillAddress('1 Main St', 'NYC', '10001');
    expect(submit.isEnabled).toBe(false);

    payment.selectMethod('credit-card');
    expect(submit.isEnabled).toBe(true);
  });

  it('submit() returns BLOCKED when button is disabled', () => {
    const { submit } = buildCheckout();
    expect(submit.submit()).toBe('BLOCKED');
  });

  it('submit() returns SUBMITTED when button is enabled', () => {
    const { address, payment, submit } = buildCheckout();

    address.fillAddress('1 Main St', 'NYC', '10001');
    payment.selectMethod('apple-pay');

    expect(submit.submit()).toBe('SUBMITTED');
  });
});

// ─── Test 3: OrderSummary Updates ─────────────────────────────────────────────

describe('Mediator: OrderSummary reflects all component changes', () => {
  it('cart:updated event propagates to OrderSummary', () => {
    const { cart, summary } = buildCheckout();

    expect(summary.totalCents).toBe(0);

    cart.addItem({ name: 'Book', priceCents: 2999 });
    expect(summary.totalCents).toBe(2999);

    cart.addItem({ name: 'Pen', priceCents: 500 });
    expect(summary.totalCents).toBe(3499);
  });

  it('payment:selected event propagates to OrderSummary', () => {
    const { payment, summary } = buildCheckout();

    expect(summary.paymentMethod).toBe('Not selected');

    payment.selectMethod('apple-pay');
    expect(summary.paymentMethod).toBe('apple-pay');

    payment.selectMethod('credit-card');
    expect(summary.paymentMethod).toBe('credit-card');
  });

  it('full checkout flow updates OrderSummary correctly', () => {
    const { cart, coupon, payment, summary } = buildCheckout();

    cart.addItem({ name: 'Keyboard', priceCents: 15000 });
    cart.addItem({ name: 'Mouse',    priceCents:  5000 });
    coupon.applyCode('SAVE10');     // -$10
    payment.selectMethod('paypal');

    expect(summary.totalCents).toBe(19000);   // 20000 - 1000
    expect(summary.discountCents).toBe(1000);
    expect(summary.paymentMethod).toBe('paypal');
  });
});

// ─── Test 4: No Direct Coupling Between Components ────────────────────────────

describe('Mediator: components are decoupled from each other', () => {
  it('CartSummary does not hold a reference to any other component', () => {
    const cart = new CartSummary();
    // CartSummary only knows about the mediator interface — not concrete siblings
    expect((cart as unknown as Record<string, unknown>)['coupon']).toBeUndefined();
    expect((cart as unknown as Record<string, unknown>)['address']).toBeUndefined();
    expect((cart as unknown as Record<string, unknown>)['submit']).toBeUndefined();
  });

  it('a custom mediator can intercept and override routing', () => {
    // Replace the mediator with a spy to verify components only call notify()
    const spyMediator: CheckoutMediator = {
      notify: vi.fn(),
    };

    const cart = new CartSummary();
    cart.setMediator(spyMediator);
    cart.addItem({ name: 'Widget', priceCents: 1000 });

    expect(spyMediator.notify).toHaveBeenCalledOnce();
    expect(spyMediator.notify).toHaveBeenCalledWith(
      cart,
      'cart:updated',
      { totalCents: 1000 },
    );
  });

  it('replacing the mediator after construction changes routing behavior', () => {
    const { cart } = buildCheckout();

    // Swap in a null-object mediator that records events without routing
    const recorded: Array<{ event: string; data: unknown }> = [];
    const recordingMediator: CheckoutMediator = {
      notify(_sender, event, data) { recorded.push({ event, data }); },
    };

    cart.setMediator(recordingMediator);
    cart.addItem({ name: 'Gadget', priceCents: 9999 });

    expect(recorded).toHaveLength(1);
    expect(recorded[0].event).toBe('cart:updated');
  });

  it('Component.receive() can be called directly without a mediator', () => {
    // Components should tolerate inbound receive() calls without crashing
    const cart = new CartSummary();
    expect(() =>
      cart.receive('coupon:applied', { discountCents: 500 }),
    ).not.toThrow();
  });
});

// ─── Test 5: Functional Variant — createEventBus ──────────────────────────────

describe('createEventBus: functional mediator', () => {
  type TestEvents = {
    'item:added':   { name: string; priceCents: number };
    'total:changed':{ totalCents: number };
    'order:placed': { orderId: string };
  };

  it('on() + emit() delivers data to all registered handlers', () => {
    const bus = createEventBus<TestEvents>();
    const handler = vi.fn();

    bus.on('item:added', handler);
    bus.emit('item:added', { name: 'Hat', priceCents: 999 });

    expect(handler).toHaveBeenCalledOnce();
    expect(handler).toHaveBeenCalledWith({ name: 'Hat', priceCents: 999 });
  });

  it('multiple handlers on the same event each receive the payload', () => {
    const bus = createEventBus<TestEvents>();
    const h1  = vi.fn();
    const h2  = vi.fn();

    bus.on('total:changed', h1);
    bus.on('total:changed', h2);
    bus.emit('total:changed', { totalCents: 5000 });

    expect(h1).toHaveBeenCalledWith({ totalCents: 5000 });
    expect(h2).toHaveBeenCalledWith({ totalCents: 5000 });
  });

  it('off() removes a specific handler without affecting others', () => {
    const bus = createEventBus<TestEvents>();
    const keep   = vi.fn();
    const remove = vi.fn();

    bus.on('order:placed', keep);
    bus.on('order:placed', remove);
    bus.off('order:placed', remove);

    bus.emit('order:placed', { orderId: 'order-42' });

    expect(keep).toHaveBeenCalledOnce();
    expect(remove).not.toHaveBeenCalled();
  });

  it('listenerCount() accurately reflects how many handlers are registered', () => {
    const bus = createEventBus<TestEvents>();
    const h1 = vi.fn();
    const h2 = vi.fn();

    expect(bus.listenerCount('item:added')).toBe(0);

    bus.on('item:added', h1);
    expect(bus.listenerCount('item:added')).toBe(1);

    bus.on('item:added', h2);
    expect(bus.listenerCount('item:added')).toBe(2);

    bus.off('item:added', h1);
    expect(bus.listenerCount('item:added')).toBe(1);
  });

  it('emitting an event with no listeners does not throw', () => {
    const bus = createEventBus<TestEvents>();
    expect(() =>
      bus.emit('order:placed', { orderId: 'no-listeners' }),
    ).not.toThrow();
  });

  it('each bus instance is fully independent', () => {
    const busA = createEventBus<TestEvents>();
    const busB = createEventBus<TestEvents>();
    const handler = vi.fn();

    busA.on('item:added', handler);
    busB.emit('item:added', { name: 'Shoe', priceCents: 4999 });

    expect(handler).not.toHaveBeenCalled(); // busA handler not triggered by busB event
  });
});
