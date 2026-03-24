// Concrete Participant: AddressForm — collects and validates the shipping address;
// notifies mediator when filled or cleared.

import type {
  CheckoutEvent,
  CheckoutEventPayload,
  CheckoutMediator,
  CheckoutParticipant,
  ShippingAddress,
} from '../types/index.js';

export class AddressFormParticipant implements CheckoutParticipant {
  readonly participantId = 'AddressForm';

  private mediator: CheckoutMediator | null = null;
  private currentAddress: ShippingAddress | null = null;

  setMediator(mediator: CheckoutMediator): void {
    this.mediator = mediator;
  }

  // ── Public actions ──────────────────────────────────────────────────────────

  fillAddress(address: ShippingAddress): void {
    const { fullName, street, city, postalCode, country } = address;
    const isValid = Boolean(fullName && street && city && postalCode && country);

    if (!isValid) {
      console.log(`[${this.participantId}] Address incomplete — all fields required.`);
      return;
    }

    this.currentAddress = address;
    console.log(
      `[${this.participantId}] Address filled: ${fullName}, ${street}, ${city} ${postalCode}, ${country}`,
    );
    this.mediator?.dispatch(this, 'address:filled', { address });
  }

  clearAddress(): void {
    this.currentAddress = null;
    console.log(`[${this.participantId}] Address cleared.`);
    this.mediator?.dispatch(this, 'address:cleared', {});
  }

  // ── Inbound events from mediator ────────────────────────────────────────────

  onEvent<E extends CheckoutEvent>(_event: E, _payload: CheckoutEventPayload<E>): void {
    // AddressForm has no inbound reactions in this scenario
  }

  // ── Accessors ───────────────────────────────────────────────────────────────

  get isFilled(): boolean {
    return this.currentAddress !== null;
  }

  get address(): ShippingAddress | null {
    return this.currentAddress;
  }
}
