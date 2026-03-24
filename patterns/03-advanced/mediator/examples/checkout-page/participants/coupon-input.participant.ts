// Concrete Participant: CouponInput — validates coupon codes and dispatches
// the result to the mediator. Never touches other participants directly.

import type {
  AppliedCoupon,
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
} from '../types/index.js';

/** In-memory coupon registry (simulates a backend lookup). */
const COUPON_REGISTRY: Record<string, AppliedCoupon> = {
  SAVE10:   { code: 'SAVE10',   discountCents: 1000, label: '$10.00 off' },
  HALF50:   { code: 'HALF50',   discountCents: 5000, label: '$50.00 off' },
  FREESHIP: { code: 'FREESHIP', discountCents:  500, label: '$5.00 off shipping' },
  WELCOME:  { code: 'WELCOME',  discountCents:  200, label: '$2.00 off your first order' },
};

export class CouponInputParticipant implements CheckoutParticipant {
  readonly participantId = 'CouponInput';

  private mediator: CheckoutMediator | null = null;
  private appliedCoupon: AppliedCoupon | null = null;

  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  // ── Public actions ──────────────────────────────────────────────────────────

  applyCode(rawCode: string, cartState: import('../types/index.js').CartState): void {
    const code = rawCode.trim().toUpperCase();
    const coupon = COUPON_REGISTRY[code];

    if (coupon) {
      this.appliedCoupon = coupon;
      console.log(`[${this.participantId}] Code "${code}" valid — ${coupon.label}`);
      this.mediator?.dispatch(this, 'coupon:applied', { coupon, cartState });
    } else {
      console.log(`[${this.participantId}] Code "${rawCode}" is invalid.`);
      this.mediator?.dispatch(this, 'coupon:rejected', {
        code: rawCode,
        reason: 'Coupon not found or expired',
      });
    }
  }

  clearCode(): void {
    this.appliedCoupon = null;
  }

  // ── Inbound events from mediator ────────────────────────────────────────────

  onEvent<E extends CheckoutEvent>(_event: E, _payload: CheckoutEventPayload<E>): void {
    // CouponInput has no inbound reactions in this scenario
  }

  // ── Accessors ───────────────────────────────────────────────────────────────

  get currentCoupon(): AppliedCoupon | null {
    return this.appliedCoupon;
  }
}
