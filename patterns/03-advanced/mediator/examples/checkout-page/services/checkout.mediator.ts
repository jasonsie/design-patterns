/**
 * CheckoutPageMediator — ConcreteMediator.
 *
 * Knows all six participants and owns every coordination rule.
 * When a participant dispatches an event, this class decides which other
 * participants receive it and in what order. No participant ever calls
 * another participant directly.
 *
 * Coordination rules
 * ──────────────────
 *   cart:item-added / cart:item-removed  → OrderSummary
 *   coupon:applied                       → CartSummary, OrderSummary
 *   coupon:rejected                      → (log only)
 *   address:filled / address:cleared     → SubmitButton
 *   payment:selected / payment:cleared   → OrderSummary, SubmitButton
 *   order:submitted                      → (terminal — log only)
 *   order:blocked                        → (log only)
 */

import type {
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
} from '../types/index.js';

import type { CartSummaryParticipant }  from '../participants/cart-summary.participant.js';
import type { CouponInputParticipant }  from '../participants/coupon-input.participant.js';
import type { AddressFormParticipant }  from '../participants/address-form.participant.js';
import type { PaymentFormParticipant }  from '../participants/payment-form.participant.js';
import type { OrderSummaryParticipant } from '../participants/order-summary.participant.js';
import type { SubmitButtonParticipant } from '../participants/submit-button.participant.js';

export interface CheckoutParticipants {
  cart:    CartSummaryParticipant;
  coupon:  CouponInputParticipant;
  address: AddressFormParticipant;
  payment: PaymentFormParticipant;
  summary: OrderSummaryParticipant;
  submit:  SubmitButtonParticipant;
}

export class CheckoutPageMediator implements CheckoutMediator {
  private readonly p: CheckoutParticipants;

  constructor(participants: CheckoutParticipants) {
    this.p = participants;

    // Inject this mediator into every participant
    for (const participant of Object.values(participants)) {
      (participant as CheckoutParticipant & { setMediator(m: CheckoutMediator): void })
        .setMediator(this);
    }
  }

  dispatch<E extends CheckoutEvent>(
    sender: CheckoutParticipant,
    event: E,
    payload: CheckoutEventPayload<E>,
  ): void {
    console.log(`\n[Mediator] <- "${event}" from ${sender.participantId}`);

    switch (event) {
      case 'cart:item-added':
      case 'cart:item-removed':
        this.p.summary.onEvent(event, payload as CheckoutEventPayload<'cart:item-added'>);
        break;

      case 'coupon:applied':
        this.p.cart.onEvent(event, payload as CheckoutEventPayload<'coupon:applied'>);
        this.p.summary.onEvent(event, payload as CheckoutEventPayload<'coupon:applied'>);
        break;

      case 'coupon:rejected': {
        const { code, reason } = payload as CheckoutEventPayload<'coupon:rejected'>;
        console.log(
          `[Mediator] Coupon "${code}" rejected — ${reason}. No participant update needed.`,
        );
        break;
      }

      case 'address:filled':
        this.p.submit.onEvent(event, payload as CheckoutEventPayload<'address:filled'>);
        break;

      case 'address:cleared':
        this.p.submit.onEvent(event, payload as CheckoutEventPayload<'address:cleared'>);
        break;

      case 'payment:selected':
        this.p.summary.onEvent(event, payload as CheckoutEventPayload<'payment:selected'>);
        this.p.submit.onEvent(event, payload as CheckoutEventPayload<'payment:selected'>);
        break;

      case 'payment:cleared':
        this.p.summary.onEvent(event, payload as CheckoutEventPayload<'payment:cleared'>);
        this.p.submit.onEvent(event, payload as CheckoutEventPayload<'payment:cleared'>);
        break;

      case 'order:submitted': {
        const { orderId } = payload as CheckoutEventPayload<'order:submitted'>;
        console.log(`[Mediator] Order confirmed — ID: ${orderId}`);
        break;
      }

      case 'order:blocked': {
        const { missingFields } = payload as CheckoutEventPayload<'order:blocked'>;
        console.log(
          `[Mediator] Submit blocked — missing: ${missingFields.join(', ')}`,
        );
        break;
      }

      default:
        console.log(`[Mediator] Unhandled event: "${event}"`);
    }
  }
}
