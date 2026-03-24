/**
 * Mediator — Checkout Page Example
 *
 * Scenario: A checkout page with 6 UI participants. Each participant only
 * talks to the mediator — never to other participants directly. The mediator
 * owns all coordination logic and routes events between participants.
 *
 * Run:
 *   npx tsx patterns/mediator/examples/checkout-page/index.ts
 */

import { CartSummaryParticipant }  from './participants/cart-summary.participant.js';
import { CouponInputParticipant }  from './participants/coupon-input.participant.js';
import { AddressFormParticipant }  from './participants/address-form.participant.js';
import { PaymentFormParticipant }  from './participants/payment-form.participant.js';
import { OrderSummaryParticipant } from './participants/order-summary.participant.js';
import { SubmitButtonParticipant } from './participants/submit-button.participant.js';
import { CheckoutPageMediator }    from './services/index.js';
import { banner, separator, formatCents } from './utils/index.js';

async function main(): Promise<void> {
  banner('Mediator — Checkout Page: Full User Journey');

  // ── Instantiate all 6 participants ──────────────────────────────────────────
  const cart    = new CartSummaryParticipant();
  const coupon  = new CouponInputParticipant();
  const address = new AddressFormParticipant();
  const payment = new PaymentFormParticipant();
  const summary = new OrderSummaryParticipant();
  const submit  = new SubmitButtonParticipant();

  // ── Wire through the mediator ───────────────────────────────────────────────
  // The mediator calls setMediator() on every participant during construction.
  // From this point on, no participant holds a reference to any other participant.
  new CheckoutPageMediator({ cart, coupon, address, payment, summary, submit });

  console.log('\nAll 6 participants wired through CheckoutPageMediator.');
  console.log('No participant holds a reference to any other participant.\n');

  // ── Step 1: User adds items to cart ────────────────────────────────────────
  separator('Step 1: User adds items to cart');
  cart.addItem({ id: 'ts-book',  name: 'TypeScript Deep Dive (ebook)',  priceCents:  999, quantity: 1 });
  cart.addItem({ id: 'keyboard', name: 'Mechanical Keyboard (TKL)',      priceCents: 12999, quantity: 1 });
  cart.addItem({ id: 'hub',      name: 'USB-C Hub (7-in-1)',             priceCents:  3499, quantity: 1 });

  const stateAfterAdd = cart.currentState;
  console.log(`\n  Cart items    : ${stateAfterAdd.itemCount}`);
  console.log(`  Cart subtotal : ${formatCents(stateAfterAdd.subtotalCents)}`);
  console.log(`  Order total   : ${formatCents(summary.currentState.totalCents)} (incl. shipping)`);

  // ── Step 2: Try to submit early — should be blocked ────────────────────────
  separator('Step 2: Try to submit early (address + payment missing)');
  const earlyResult = submit.placeOrder();
  console.log(`\n  Result: ${earlyResult}`);

  // ── Step 3: Try an invalid coupon ──────────────────────────────────────────
  separator('Step 3: Apply an invalid coupon code');
  coupon.applyCode('BLACKFRIDAY99', cart.currentState);
  console.log(`\n  Cart subtotal unchanged: ${formatCents(cart.currentState.subtotalCents)}`);

  // ── Step 4: Apply a valid coupon ───────────────────────────────────────────
  separator('Step 4: Apply valid coupon SAVE10');
  coupon.applyCode('SAVE10', cart.currentState);

  const couponData = coupon.currentCoupon;
  console.log(`\n  Coupon applied : "${couponData?.code}" (${couponData?.label})`);
  console.log(`  Cart total now : ${formatCents(cart.currentState.totalCents)}`);
  console.log(
    `  Order summary  : total=${formatCents(summary.currentState.totalCents)}, discount=${formatCents(summary.currentState.discountCents)}`,
  );

  // ── Step 5: Fill in shipping address ──────────────────────────────────────
  separator('Step 5: Fill in shipping address');
  address.fillAddress({
    fullName:   'Jane Developer',
    street:     '456 Tech Ave',
    city:       'Taipei',
    postalCode: '10658',
    country:    'Taiwan',
  });
  console.log(`\n  Address filled  : ${address.isFilled}`);
  console.log(`  Submit enabled? : ${submit.isEnabled}  (payment still needed)`);

  // ── Step 6: Select payment method ─────────────────────────────────────────
  separator('Step 6: Select payment method');
  payment.selectMethod('credit-card');
  console.log(`\n  Payment selected : ${payment.currentSelection?.label}`);
  console.log(`  Submit enabled?  : ${submit.isEnabled}`);
  console.log(`  Order payment    : ${summary.currentState.paymentMethod}`);

  // ── Step 7: Place the order ────────────────────────────────────────────────
  separator('Step 7: Place the order');
  const finalResult = submit.placeOrder();
  console.log(`\n  Submit outcome: ${finalResult}`);

  // ── Final breakdown ────────────────────────────────────────────────────────
  separator('Final Order Summary');
  const finalOrder  = summary.currentState;
  const finalCart   = cart.currentState;
  const finalAddr   = address.address!;

  console.log(`  Items in cart     : ${finalCart.itemCount}`);
  console.log(`  Subtotal          : ${formatCents(finalOrder.subtotalCents)}`);
  console.log(`  Coupon discount   : -${formatCents(finalOrder.discountCents)}`);
  console.log(`  Shipping          : ${formatCents(finalOrder.shippingCents)}`);
  console.log(`  Total charged     : ${formatCents(finalOrder.totalCents)}`);
  console.log(`  Payment method    : ${finalOrder.paymentMethod}`);
  console.log(`  Ship to           : ${finalAddr.fullName}, ${finalAddr.street}, ${finalAddr.city} ${finalAddr.postalCode}`);

  console.log('');
  banner('Key takeaway');
  console.log('  Every participant sent events only to the mediator.');
  console.log('  The mediator decided who reacted and how.');
  console.log('  No spaghetti of cross-participant event listeners.');
  console.log('═'.repeat(54));
}

main().catch(console.error);
