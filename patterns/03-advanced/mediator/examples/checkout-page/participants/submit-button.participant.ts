// Concrete Participant: SubmitButton — enabled only when both address AND
// payment are provided. Emits order:submitted or order:blocked events.

import type {
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
} from '../types/index.js';

export class SubmitButtonParticipant implements CheckoutParticipant {
  readonly participantId = 'SubmitButton';

  private mediator: CheckoutMediator | null = null;

  private _addressFilled   = false;
  private _paymentSelected = false;

  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  // ── Public actions ────────────────────────────────────────────────────────

  /** Simulate the user clicking the "Place Order" button. */
  placeOrder(): 'SUBMITTED' | 'BLOCKED' {
    if (!this._enabled) {
      const missing: string[] = [];
      if (!this._addressFilled)   missing.push('shipping address');
      if (!this._paymentSelected) missing.push('payment method');

      console.log(
        `[${this.participantId}] Cannot submit — missing: ${missing.join(', ')}.`,
      );
      this.mediator?.dispatch(this, 'order:blocked', { missingFields: missing });
      return 'BLOCKED';
    }

    const orderId    = `ORD-${Date.now()}`;
    const timestamp  = Date.now();
    console.log(`[${this.participantId}] Order placed! ID: ${orderId}`);
    this.mediator?.dispatch(this, 'order:submitted', { orderId, timestamp });
    return 'SUBMITTED';
  }

  // ── Inbound events from mediator ──────────────────────────────────────────

  onEvent<E extends CheckoutEvent>(event: E, payload: CheckoutEventPayload<E>): void {
    if (event === 'address:filled') {
      this._addressFilled = true;
      this.logReadiness();
    }
    if (event === 'address:cleared') {
      this._addressFilled = false;
      this.logReadiness();
    }
    if (event === 'payment:selected') {
      this._paymentSelected = true;
      this.logReadiness();
    }
    if (event === 'payment:cleared') {
      this._paymentSelected = false;
      this.logReadiness();
    }
    void payload;
  }

  // ── Accessors ─────────────────────────────────────────────────────────────

  get isEnabled(): boolean {
    return this._enabled;
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private get _enabled(): boolean {
    return this._addressFilled && this._paymentSelected;
  }

  private logReadiness(): void {
    const status = this._enabled ? 'ENABLED' : 'disabled';
    console.log(
      `[${this.participantId}] ${status} — address: ${this._addressFilled}, payment: ${this._paymentSelected}`,
    );
  }
}
