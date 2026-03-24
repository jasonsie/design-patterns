/**
 * Facade Pattern — Analytics Tracking Domain
 *
 * Intent (GoF): Provide a unified interface to a set of interfaces in a subsystem.
 * Facade defines a higher-level interface that makes the subsystem easier to use.
 *
 * Participants:
 *   - IAnalyticsAdapter  : interface that each subsystem class implements
 *   - GA4Tracker         : subsystem class — wraps GA4's gtag() API
 *   - MetaPixelTracker   : subsystem class — wraps Meta's fbq() global
 *   - GTMTracker         : subsystem class — wraps Google Tag Manager's dataLayer
 *   - AnalyticsFacade    : THE FACADE — unified interface; clients never touch the above
 *
 * Key nuance (from GoF):
 *   "It doesn't prevent applications from using subsystem classes if they need to.
 *    Thus you can choose between ease of use and generality."
 *   — The facade simplifies, but does NOT hide. Subsystem classes remain directly usable.
 */

// ─── Event types (discriminated union) ───────────────────────────────────────

/**
 * TrackingEvent — discriminated union.
 *
 * The `name` field is the discriminant. TypeScript narrows `payload` to the
 * correct shape in each switch/case branch — no casts, no `any`.
 */
export type TrackingEvent =
  | { name: 'page_view';    payload: { path: string; title: string } }
  | { name: 'purchase';     payload: { orderId: string; value: number; currency: string } }
  | { name: 'add_to_cart';  payload: { productId: string; name: string; price: number } }
  | { name: 'begin_checkout'; payload: { cartValue: number; itemCount: number } }
  | { name: 'sign_up';      payload: { method: 'email' | 'google' | 'facebook' } };

export type EventName = TrackingEvent['name'];

// ─── Subsystem interface (AnalyticsAdapter) ───────────────────────────────────

/**
 * IAnalyticsAdapter — the narrow interface the Facade uses to talk to each vendor.
 *
 * Each subsystem class wraps one vendor's SDK. The Facade only knows this interface.
 * Subsystem classes have NO knowledge of the Facade — they don't reference it.
 */
export interface IAnalyticsAdapter {
  /** Human-readable vendor name — used in logs */
  readonly name: string;

  /**
   * Initialize the vendor SDK (load script, call vendor init function, etc.).
   * Must be idempotent — calling twice should be safe.
   */
  init(): Promise<void>;

  /**
   * Send a single tracking event to this vendor.
   * Must NOT throw — catch internally and log/no-op on error.
   */
  track(event: TrackingEvent): Promise<void>;
}

// ─── Subsystem class 1: GA4 ───────────────────────────────────────────────────

/**
 * GA4Tracker — subsystem class.
 *
 * Wraps Google Analytics 4's gtag() API. In a real browser environment,
 * it would load the gtag script dynamically and forward events.
 * Here we simulate the initialization delay and event formatting.
 *
 * GA4 event format: gtag('event', eventName, { parameter: value, ... })
 * GA4 uses snake_case event names and flat parameter objects.
 */
export class GA4Tracker implements IAnalyticsAdapter {
  readonly name = 'Google Analytics 4';
  private initialized = false;

  constructor(private readonly measurementId: string) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    // Simulate: load https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXX
    await simulateScriptLoad(`gtag.js?id=${this.measurementId}`, 80);

    // Simulate: window.dataLayer = []; gtag('js', new Date()); gtag('config', measurementId)
    console.log(`[GA4] Initialized with measurementId=${this.measurementId}`);
    this.initialized = true;
  }

  async track(event: TrackingEvent): Promise<void> {
    // GA4 uses snake_case names — already matched in our union
    // Each event maps to a specific gtag parameter shape
    switch (event.name) {
      case 'page_view':
        console.log(`[GA4] gtag('event', 'page_view', { page_path: '${event.payload.path}', page_title: '${event.payload.title}' })`);
        break;
      case 'purchase':
        console.log(`[GA4] gtag('event', 'purchase', { transaction_id: '${event.payload.orderId}', value: ${event.payload.value}, currency: '${event.payload.currency}' })`);
        break;
      case 'add_to_cart':
        console.log(`[GA4] gtag('event', 'add_to_cart', { items: [{ item_id: '${event.payload.productId}', item_name: '${event.payload.name}', price: ${event.payload.price} }] })`);
        break;
      case 'begin_checkout':
        console.log(`[GA4] gtag('event', 'begin_checkout', { value: ${event.payload.cartValue}, num_items: ${event.payload.itemCount} })`);
        break;
      case 'sign_up':
        console.log(`[GA4] gtag('event', 'sign_up', { method: '${event.payload.method}' })`);
        break;
    }
  }
}

// ─── Subsystem class 2: Meta Pixel ───────────────────────────────────────────

/**
 * MetaPixelTracker — subsystem class.
 *
 * Wraps Meta's fbq() global function. Requires its own initialization with a pixelId,
 * and uses entirely different event names and payload shapes from GA4.
 *
 * Meta Pixel event format:
 *   - Standard events: fbq('track', 'Purchase', { value: 29.99, currency: 'USD' })
 *   - Custom events:   fbq('trackCustom', 'MyEvent', { ... })
 *
 * Notable difference: Meta uses PascalCase standard event names (Purchase, AddToCart),
 * whereas GA4 uses snake_case (purchase, add_to_cart).
 */
export class MetaPixelTracker implements IAnalyticsAdapter {
  readonly name = 'Meta Pixel';
  private initialized = false;

  constructor(private readonly pixelId: string) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    // Simulate: load connect.facebook.net/en_US/fbevents.js
    await simulateScriptLoad('fbevents.js', 120);

    // Simulate: fbq('init', pixelId); fbq('track', 'PageView')
    console.log(`[MetaPixel] Initialized with pixelId=${this.pixelId}`);
    this.initialized = true;
  }

  async track(event: TrackingEvent): Promise<void> {
    // Meta uses PascalCase standard event names — different from GA4's snake_case
    switch (event.name) {
      case 'page_view':
        // Meta auto-fires PageView on init, but we can fire manually too
        console.log(`[MetaPixel] fbq('track', 'PageView') — path: ${event.payload.path}`);
        break;
      case 'purchase':
        console.log(`[MetaPixel] fbq('track', 'Purchase', { value: ${event.payload.value}, currency: '${event.payload.currency}', order_id: '${event.payload.orderId}' })`);
        break;
      case 'add_to_cart':
        console.log(`[MetaPixel] fbq('track', 'AddToCart', { content_ids: ['${event.payload.productId}'], value: ${event.payload.price}, currency: 'TWD' })`);
        break;
      case 'begin_checkout':
        console.log(`[MetaPixel] fbq('track', 'InitiateCheckout', { value: ${event.payload.cartValue}, num_items: ${event.payload.itemCount} })`);
        break;
      case 'sign_up':
        console.log(`[MetaPixel] fbq('track', 'CompleteRegistration', { method: '${event.payload.method}' })`);
        break;
    }
  }
}

// ─── Subsystem class 3: GTM ───────────────────────────────────────────────────

/**
 * GTMTracker — subsystem class.
 *
 * Wraps Google Tag Manager's dataLayer push interface. GTM is itself a container
 * that dispatches events to downstream tags — so the "event format" here is the
 * dataLayer object schema that GTM rules listen to.
 *
 * GTM dataLayer format:
 *   window.dataLayer.push({ event: 'eventName', ecommerce: { ... }, user: { ... } })
 *
 * GTM is unusual: it has its own container-level initialization, and downstream tags
 * are configured inside the GTM web UI — not in code.
 */
export class GTMTracker implements IAnalyticsAdapter {
  readonly name = 'Google Tag Manager';
  private initialized = false;

  constructor(private readonly containerId: string) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    // Simulate: load www.googletagmanager.com/gtm.js?id=GTM-XXXXXX
    await simulateScriptLoad(`gtm.js?id=${this.containerId}`, 60);

    // Simulate: window.dataLayer = window.dataLayer || []; dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    console.log(`[GTM] Initialized with containerId=${this.containerId}`);
    this.initialized = true;
  }

  async track(event: TrackingEvent): Promise<void> {
    // GTM uses a flat push-to-dataLayer model; downstream tags read these properties
    switch (event.name) {
      case 'page_view':
        console.log(`[GTM] dataLayer.push({ event: 'pageView', pagePath: '${event.payload.path}', pageTitle: '${event.payload.title}' })`);
        break;
      case 'purchase':
        console.log(`[GTM] dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: '${event.payload.orderId}', value: ${event.payload.value}, currency: '${event.payload.currency}' } })`);
        break;
      case 'add_to_cart':
        console.log(`[GTM] dataLayer.push({ event: 'addToCart', ecommerce: { items: [{ id: '${event.payload.productId}', name: '${event.payload.name}', price: ${event.payload.price} }] } })`);
        break;
      case 'begin_checkout':
        console.log(`[GTM] dataLayer.push({ event: 'beginCheckout', ecommerce: { value: ${event.payload.cartValue}, items_count: ${event.payload.itemCount} } })`);
        break;
      case 'sign_up':
        console.log(`[GTM] dataLayer.push({ event: 'signUp', method: '${event.payload.method}' })`);
        break;
    }
  }
}

// ─── THE FACADE ───────────────────────────────────────────────────────────────

/**
 * AnalyticsFacade — THE FACADE.
 *
 * This is the single interface the rest of the application uses.
 * It hides all vendor-specific complexity:
 *   - Which vendors exist
 *   - How each vendor initializes (async script loading, API calls)
 *   - What event format each vendor expects
 *   - How to handle vendor failures in isolation
 *   - How to queue events fired before initialization completes
 *
 * GoF: "The Facade knows which subsystem classes are responsible for a request
 *       and delegates client requests to appropriate subsystem objects."
 *
 * Key behaviors:
 *   1. register(adapter) — chainable; supports any number of adapters
 *   2. init() — initializes all adapters in parallel; one failure doesn't kill others
 *   3. Pre-init queue — events tracked before init() resolves are buffered and replayed
 *   4. Per-adapter error isolation — one adapter throwing doesn't stop event delivery to others
 */
export class AnalyticsFacade {
  private readonly adapters: IAnalyticsAdapter[] = [];
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  /** Queue for events fired before init() completes */
  private readonly preInitQueue: TrackingEvent[] = [];

  /**
   * Register a vendor adapter.
   * Returns `this` for chaining: analytics.register(a).register(b).register(c)
   */
  register(adapter: IAnalyticsAdapter): this {
    this.adapters.push(adapter);
    return this;
  }

  /**
   * Initialize all registered adapters in parallel.
   *
   * Uses Promise.allSettled — not Promise.all — so one adapter's failure
   * (network error, ad blocker, script error) does not prevent others from loading.
   *
   * After init, drains the pre-init event queue in order.
   */
  async init(): Promise<void> {
    // Guard: only initialize once
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      console.log(`[AnalyticsFacade] Initializing ${this.adapters.length} adapter(s)...`);

      // Initialize all adapters in parallel — allSettled never rejects
      const results = await Promise.allSettled(
        this.adapters.map(adapter => adapter.init()),
      );

      // Log outcome per adapter
      results.forEach((result, i) => {
        const adapterName = this.adapters[i]?.name ?? `adapter[${i}]`;
        if (result.status === 'fulfilled') {
          console.log(`[AnalyticsFacade] ${adapterName}: initialized OK`);
        } else {
          console.error(`[AnalyticsFacade] ${adapterName}: init FAILED —`, result.reason);
        }
      });

      this.initialized = true;

      // Drain pre-init queue — events fired before init() resolved
      if (this.preInitQueue.length > 0) {
        console.log(`[AnalyticsFacade] Draining ${this.preInitQueue.length} queued event(s)...`);
        for (const event of this.preInitQueue) {
          await this.dispatchToAll(event);
        }
        this.preInitQueue.length = 0; // clear the queue
      }
    })();

    return this.initPromise;
  }

  /**
   * Track an event across all registered adapters.
   *
   * If called before init() completes, the event is queued and replayed after
   * initialization — no events are silently dropped.
   *
   * Per-adapter try/catch ensures one vendor error does not prevent delivery to others.
   */
  async track(event: TrackingEvent): Promise<void> {
    if (!this.initialized) {
      // Queue the event — it will be replayed after init()
      this.preInitQueue.push(event);
      console.log(`[AnalyticsFacade] Queued event '${event.name}' (not yet initialized)`);
      return;
    }

    await this.dispatchToAll(event);
  }

  /**
   * Dispatch an event to ALL adapters with per-adapter error isolation.
   * Private — clients never call this; they call track().
   */
  private async dispatchToAll(event: TrackingEvent): Promise<void> {
    await Promise.allSettled(
      this.adapters.map(async (adapter) => {
        try {
          await adapter.track(event);
        } catch (err) {
          // One adapter failing must never stop the others
          console.error(`[AnalyticsFacade] ${adapter.name} threw on '${event.name}':`, err);
        }
      }),
    );
  }

  /** Returns names of all registered adapters — useful for debugging */
  getRegisteredAdapters(): string[] {
    return this.adapters.map(a => a.name);
  }

  /** Returns whether the facade has been initialized */
  isInitialized(): boolean {
    return this.initialized;
  }
}

// ─── Functional variant ───────────────────────────────────────────────────────

/**
 * Functional variant: createAnalyticsFacade
 *
 * The same Facade pattern expressed using closures rather than a class.
 * This is how modern TypeScript modules often implement singletons —
 * no `new`, no `this`, but the same structural guarantee.
 *
 * The returned object's public API is identical to AnalyticsFacade:
 *   register() / init() / track()
 */
export function createAnalyticsFacade() {
  const adapters: IAnalyticsAdapter[] = [];
  let initialized = false;
  let initPromise: Promise<void> | null = null;
  const preInitQueue: TrackingEvent[] = [];

  async function dispatchToAll(event: TrackingEvent): Promise<void> {
    await Promise.allSettled(
      adapters.map(async (adapter) => {
        try {
          await adapter.track(event);
        } catch (err) {
          console.error(`[facade] ${adapter.name} threw on '${event.name}':`, err);
        }
      }),
    );
  }

  return {
    register(adapter: IAnalyticsAdapter) {
      adapters.push(adapter);
      return this; // enable chaining
    },

    async init(): Promise<void> {
      if (initPromise) return initPromise;

      initPromise = (async () => {
        await Promise.allSettled(adapters.map(a => a.init()));
        initialized = true;
        for (const event of preInitQueue) {
          await dispatchToAll(event);
        }
        preInitQueue.length = 0;
      })();

      return initPromise;
    },

    async track(event: TrackingEvent): Promise<void> {
      if (!initialized) {
        preInitQueue.push(event);
        return;
      }
      await dispatchToAll(event);
    },
  };
}

// ─── Utilities ────────────────────────────────────────────────────────────────

/**
 * Simulate async script loading (used by subsystem classes to mimic real SDK init).
 * In a real browser context, this would be `document.createElement('script')` + onload.
 */
export async function simulateScriptLoad(src: string, delayMs: number): Promise<void> {
  return new Promise(resolve => setTimeout(() => {
    // In real code: resolve when script.onload fires
    resolve();
  }, delayMs));
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo() {
  console.log('=== Facade Pattern Demo: Analytics Tracking ===\n');

  // THE FACADE — the only thing business logic ever imports
  const analytics = new AnalyticsFacade();

  analytics
    .register(new GA4Tracker('G-DEMO1234'))
    .register(new MetaPixelTracker('9876543210'))
    .register(new GTMTracker('GTM-DEMO99'));

  // Fire an event BEFORE init() resolves — should be queued, not dropped
  console.log('--- Firing event before init() resolves (should queue) ---');
  const earlyTrack = analytics.track({ name: 'page_view', payload: { path: '/', title: 'Home' } });

  // Initialize all adapters in parallel
  console.log('\n--- Initializing all adapters in parallel ---');
  await analytics.init();

  // Wait for early track to resolve (it was queued and drained during init)
  await earlyTrack;

  console.log('\n--- Business logic fires events — no knowledge of GA4/Meta/GTM ---');

  await analytics.track({
    name: 'add_to_cart',
    payload: { productId: 'SKU-001', name: 'TypeScript Handbook', price: 599 },
  });

  await analytics.track({
    name: 'begin_checkout',
    payload: { cartValue: 1798, itemCount: 3 },
  });

  await analytics.track({
    name: 'purchase',
    payload: { orderId: 'ORD-20240101-001', value: 1798, currency: 'TWD' },
  });

  await analytics.track({
    name: 'sign_up',
    payload: { method: 'google' },
  });

  console.log('\n--- Registered adapters:', analytics.getRegisteredAdapters());

  console.log('\n=== KEY INSIGHT ===');
  console.log('Business code called analytics.track() 5 times.');
  console.log('It never imported GA4Tracker, MetaPixelTracker, or GTMTracker.');
  console.log('Each event was delivered to all 3 vendors with different formats.');
  console.log('One vendor failure would NOT have broken delivery to the others.');

  // Demonstrate: Facade does NOT prevent direct access to subsystem
  console.log('\n--- Facade does NOT prevent direct subsystem access (GoF: ease of use vs generality) ---');
  const ga4Direct = new GA4Tracker('G-DIRECT');
  await ga4Direct.init();
  // You could call GA4-specific APIs directly when you need advanced features
  console.log('Direct access to GA4Tracker is still possible when needed.');
}

demo().catch(console.error);
