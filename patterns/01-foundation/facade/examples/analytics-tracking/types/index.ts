/**
 * types/index.ts — Domain types for the analytics-tracking example
 *
 * All interfaces, discriminated unions, and enums for this domain.
 * Zero implementation logic — pure type definitions only.
 */

// ─── Event discriminated union ────────────────────────────────────────────────

/**
 * AnalyticsEvent — discriminated union.
 *
 * The `name` field is the type discriminant.
 * TypeScript narrows `payload` to the correct shape in each switch/case branch.
 * This means each adapter gets full compile-time type safety on the payload —
 * no `as any`, no optional fields, no runtime shape checks needed.
 *
 * To add a new event type: add a new union member here. TypeScript will flag
 * any adapter that doesn't handle it in its switch statement (if exhaustive
 * checks are in place).
 */
export type AnalyticsEvent =
  | { name: 'page_view';     payload: PageViewPayload }
  | { name: 'purchase';      payload: PurchasePayload }
  | { name: 'add_to_cart';   payload: AddToCartPayload }
  | { name: 'begin_checkout'; payload: BeginCheckoutPayload }
  | { name: 'sign_up';       payload: SignUpPayload }
  | { name: 'search';        payload: SearchPayload };

/** Convenience type: the string union of all valid event names */
export type EventName = AnalyticsEvent['name'];

// ─── Payload types (one per event) ───────────────────────────────────────────

export interface PageViewPayload {
  readonly path: string;
  readonly title: string;
  readonly referrer?: string;
}

export interface PurchasePayload {
  readonly orderId: string;
  readonly value: number;
  readonly currency: string;
  readonly items: ReadonlyArray<{
    readonly productId: string;
    readonly name: string;
    readonly price: number;
    readonly quantity: number;
  }>;
}

export interface AddToCartPayload {
  readonly productId: string;
  readonly name: string;
  readonly price: number;
  readonly quantity: number;
}

export interface BeginCheckoutPayload {
  readonly cartValue: number;
  readonly itemCount: number;
  readonly couponCode?: string;
}

export interface SignUpPayload {
  readonly method: 'email' | 'google' | 'facebook' | 'apple';
}

export interface SearchPayload {
  readonly query: string;
  readonly resultCount: number;
}

// ─── Adapter interface ────────────────────────────────────────────────────────

/**
 * AnalyticsAdapter — the interface each vendor adapter must implement.
 *
 * This is the "Target" interface from the Facade's perspective.
 * The Facade only talks to this interface — never to vendor SDKs directly.
 *
 * Contract requirements:
 *   - init() must be idempotent (safe to call multiple times)
 *   - track() must NOT throw — catch and log internally
 *   - Both methods return Promises (all vendor SDKs are async)
 */
export interface AnalyticsAdapter {
  /** Human-readable vendor name — used in logs and diagnostics */
  readonly name: string;

  /**
   * Initialize the vendor's SDK.
   * Typically: load a script tag, call a vendor init function, set cookies.
   * Must be safe to call multiple times.
   */
  init(): Promise<void>;

  /**
   * Send a tracking event to this vendor in the vendor's required format.
   * The adapter is responsible for translating from AnalyticsEvent to the
   * vendor-specific API call.
   */
  track(event: AnalyticsEvent): Promise<void>;
}

// ─── Service config types ─────────────────────────────────────────────────────

export interface GA4Config {
  readonly measurementId: string;
  readonly debugMode?: boolean;
}

export interface MetaPixelConfig {
  readonly pixelId: string;
  readonly autoPageView?: boolean;
}

export interface GTMConfig {
  readonly containerId: string;
  readonly dataLayerName?: string;
}

// ─── Facade state ─────────────────────────────────────────────────────────────

export type FacadeStatus = 'idle' | 'initializing' | 'ready' | 'error';

export interface AdapterStatus {
  readonly name: string;
  readonly status: 'ok' | 'failed';
  readonly error?: string;
}
