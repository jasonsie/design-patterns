// Concrete Participant: OrderSummary — displays the live order breakdown;
// updates whenever the cart, coupon, or payment selection changes.

import type {
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
  OrderSummaryState,
} from '../types/index.js';

const SHIPPING_CENTS = 500; // flat $5.00 shipping

export class OrderSummaryParticipant implements CheckoutParticipant {
  readonly participantId = 'OrderSummary';

  private mediator: CheckoutMediator | null = null;

  private _subtotalCents    = 0;
  private _discountCents    = 0;
  private _paymentMethod    = 'Not selected';
  private _couponCode: string | null = null;

  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  // ── Inbound events from mediator ──────────────────────────────────────────

  onEvent<E extends CheckoutEvent>(event: E, payload: CheckoutEventPayload<E>): void {
    if (event === 'cart:item-added' || event === 'cart:item-removed') {
      const { cartState } = payload as CheckoutEventPayload<'cart:item-added'>;
      this._subtotalCents = cartState.subtotalCents;
      this._discountCents = cartState.discountCents;
      console.log(
        `[${this.participantId}] Cart updated — subtotal: ${this.fmt(this._subtotalCents)}, total: ${this.fmt(this.currentState.totalCents)}`,
      );
    }

    if (event === 'coupon:applied') {
      const { coupon, cartState } = payload as CheckoutEventPayload<'coupon:applied'>;
      this._discountCents = coupon.discountCents;
      this._subtotalCents = cartState.subtotalCents;
      this._couponCode    = coupon.code;
      console.log(
        `[${this.participantId}] Coupon "${coupon.code}" — saving ${this.fmt(coupon.discountCents)}, new total: ${this.fmt(this.currentState.totalCents)}`,
      );
    }

    if (event === 'payment:selected') {
      const { selection } = payload as CheckoutEventPayload<'payment:selected'>;
      this._paymentMethod = selection.label;
      console.log(
        `[${this.participantId}] Payment method: ${selection.label}`,
      );
    }

    if (event === 'payment:cleared') {
      this._paymentMethod = 'Not selected';
      console.log(`[${this.participantId}] Payment cleared.`);
    }
  }

  // ── State accessor ────────────────────────────────────────────────────────

  get currentState(): OrderSummaryState {
    const totalCents = Math.max(
      0,
      this._subtotalCents - this._discountCents + SHIPPING_CENTS,
    );
    return {
      subtotalCents:  this._subtotalCents,
      discountCents:  this._discountCents,
      shippingCents:  SHIPPING_CENTS,
      totalCents,
      paymentMethod:  this._paymentMethod,
      couponCode:     this._couponCode,
    };
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private fmt(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}
