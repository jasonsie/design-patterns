// Concrete Participant: CartSummary — owns item list and running total;
// notifies mediator when items are added/removed.

import type {
  CartItem,
  CartState,
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
} from '../types/index.js';

export class CartSummaryParticipant implements CheckoutParticipant {
  readonly participantId = 'CartSummary';

  private mediator: CheckoutMediator | null = null;
  private items: CartItem[] = [];
  private discountCents = 0;

  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  // ── Public actions ──────────────────────────────────────────────────────────

  addItem(item: CartItem): void {
    this.items.push(item);
    const state = this.buildState();
    console.log(
      `[${this.participantId}] Added "${item.name}" (x${item.quantity}) — subtotal: ${this.fmt(state.subtotalCents)}`,
    );
    this.mediator?.dispatch(this, 'cart:item-added', { item, cartState: state });
  }

  removeItem(itemId: string): void {
    const before = this.items.length;
    this.items = this.items.filter((i) => i.id !== itemId);
    if (this.items.length === before) return;
    const state = this.buildState();
    console.log(
      `[${this.participantId}] Removed item ${itemId} — subtotal: ${this.fmt(state.subtotalCents)}`,
    );
    this.mediator?.dispatch(this, 'cart:item-removed', { itemId, cartState: state });
  }

  // ── Inbound events from mediator ────────────────────────────────────────────

  onEvent<E extends CheckoutEvent>(event: E, payload: CheckoutEventPayload<E>): void {
    if (event === 'coupon:applied') {
      const { coupon } = payload as CheckoutEventPayload<'coupon:applied'>;
      this.discountCents = coupon.discountCents;
      const newTotal = this.buildState().totalCents;
      console.log(
        `[${this.participantId}] Coupon "${coupon.code}" applied — total now: ${this.fmt(newTotal)}`,
      );
    }
  }

  // ── State accessors ─────────────────────────────────────────────────────────

  get currentState(): CartState {
    return this.buildState();
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  private buildState(): CartState {
    const subtotalCents = this.items.reduce(
      (sum, item) => sum + item.priceCents * item.quantity,
      0,
    );
    const totalCents = Math.max(0, subtotalCents - this.discountCents);
    const itemCount = this.items.reduce((sum, item) => sum + item.quantity, 0);
    return {
      items: [...this.items],
      subtotalCents,
      discountCents: this.discountCents,
      totalCents,
      itemCount,
    };
  }

  private fmt(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}
