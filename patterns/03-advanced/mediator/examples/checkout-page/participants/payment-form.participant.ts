// Concrete Participant: PaymentForm — lets the user select a payment method;
// notifies the mediator so OrderSummary and SubmitButton can react.

import type {
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
  PaymentMethod,
  PaymentSelection,
} from '../types/index.js';

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  'credit-card': 'Credit Card',
  'paypal':      'PayPal',
  'apple-pay':   'Apple Pay',
  'line-pay':    'LINE Pay',
};

export class PaymentFormParticipant implements CheckoutParticipant {
  readonly participantId = 'PaymentForm';

  private mediator: CheckoutMediator | null = null;
  private selection: PaymentSelection | null = null;

  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  // ── Public actions ──────────────────────────────────────────────────────────

  selectMethod(method: PaymentMethod): void {
    const label = PAYMENT_LABELS[method];
    this.selection = { method, label };
    console.log(`[${this.participantId}] Selected: ${label}`);
    this.mediator?.dispatch(this, 'payment:selected', { selection: this.selection });
  }

  clearMethod(): void {
    this.selection = null;
    console.log(`[${this.participantId}] Payment cleared.`);
    this.mediator?.dispatch(this, 'payment:cleared', {});
  }

  // ── Inbound events from mediator ────────────────────────────────────────────

  onEvent<E extends CheckoutEvent>(_event: E, _payload: CheckoutEventPayload<E>): void {
    // PaymentForm has no inbound reactions in this scenario
  }

  // ── Accessors ───────────────────────────────────────────────────────────────

  get isSelected(): boolean {
    return this.selection !== null;
  }

  get currentSelection(): PaymentSelection | null {
    return this.selection;
  }
}
