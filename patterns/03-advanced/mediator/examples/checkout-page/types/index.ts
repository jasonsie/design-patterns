/**
 * types/index.ts
 *
 * All domain interfaces, types, and enums for the checkout-page example.
 * Zero implementation logic — pure type contracts only.
 */

// ─── Cart Domain ───────────────────────────────────────────────────────────────

/** A single product line-item in the cart. */
export interface CartItem {
  readonly id: string;
  readonly name: string;
  readonly priceCents: number;
  readonly quantity: number;
}

/** Current state snapshot of the cart. */
export interface CartState {
  readonly items: readonly CartItem[];
  readonly subtotalCents: number;
  readonly discountCents: number;
  readonly totalCents: number;
  readonly itemCount: number;
}

// ─── Coupon Domain ─────────────────────────────────────────────────────────────

export type CouponStatus = 'idle' | 'applied' | 'invalid';

/** Validated coupon data once a code is accepted. */
export interface AppliedCoupon {
  readonly code: string;
  readonly discountCents: number;
  readonly label: string; // e.g. "$10 off"
}

// ─── Address Domain ────────────────────────────────────────────────────────────

export interface ShippingAddress {
  readonly fullName: string;
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

// ─── Payment Domain ────────────────────────────────────────────────────────────

export type PaymentMethod = 'credit-card' | 'paypal' | 'apple-pay' | 'line-pay';

export interface PaymentSelection {
  readonly method: PaymentMethod;
  readonly label: string;
}

// ─── Order Summary Domain ──────────────────────────────────────────────────────

/** Everything the order summary panel needs to display. */
export interface OrderSummaryState {
  readonly subtotalCents: number;
  readonly discountCents: number;
  readonly shippingCents: number;
  readonly totalCents: number;
  readonly paymentMethod: string;
  readonly couponCode: string | null;
}

// ─── Mediator Events ───────────────────────────────────────────────────────────

/**
 * Typed map of every event that flows through the checkout mediator.
 * Keys are event names; values are the event payload type.
 */
export interface CheckoutEventMap {
  'cart:item-added':     { item: CartItem; cartState: CartState };
  'cart:item-removed':   { itemId: string; cartState: CartState };
  'coupon:applied':      { coupon: AppliedCoupon; cartState: CartState };
  'coupon:rejected':     { code: string; reason: string };
  'address:filled':      { address: ShippingAddress };
  'address:cleared':     Record<string, never>;
  'payment:selected':    { selection: PaymentSelection };
  'payment:cleared':     Record<string, never>;
  'order:submitted':     { orderId: string; timestamp: number };
  'order:blocked':       { missingFields: string[] };
}

export type CheckoutEvent = keyof CheckoutEventMap;
export type CheckoutEventPayload<E extends CheckoutEvent> = CheckoutEventMap[E];

// ─── Participant Interface ─────────────────────────────────────────────────────

/**
 * Every checkout page participant (Colleague) must implement this contract.
 * Participants send events outward via the mediator and receive inbound
 * events through `onEvent()`.
 */
export interface CheckoutParticipant {
  readonly participantId: string;
  onEvent<E extends CheckoutEvent>(event: E, payload: CheckoutEventPayload<E>): void;
}

// ─── Mediator Interface ────────────────────────────────────────────────────────

/** The mediator's public surface — what participants call to emit events. */
export interface CheckoutMediator {
  dispatch<E extends CheckoutEvent>(
    sender: CheckoutParticipant,
    event: E,
    payload: CheckoutEventPayload<E>,
  ): void;
}
