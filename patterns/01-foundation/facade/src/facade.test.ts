import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  AnalyticsFacade,
  createAnalyticsFacade,
  GA4Tracker,
  MetaPixelTracker,
  GTMTracker,
  type IAnalyticsAdapter,
  type TrackingEvent,
} from './facade.js';

// ─── Test helpers ─────────────────────────────────────────────────────────────

/** Creates a mock adapter for testing — records all calls */
function createMockAdapter(name: string, initDelay = 0): IAnalyticsAdapter & {
  initCalls: number;
  trackedEvents: TrackingEvent[];
} {
  let initCalls = 0;
  const trackedEvents: TrackingEvent[] = [];

  return {
    name,
    initCalls,
    trackedEvents,
    async init() {
      initCalls++;
      (this as { initCalls: number }).initCalls = initCalls;
      if (initDelay > 0) {
        await new Promise(r => setTimeout(r, initDelay));
      }
    },
    async track(event: TrackingEvent) {
      trackedEvents.push(event);
    },
  };
}

/** Creates a failing mock adapter */
function createFailingAdapter(name: string, failOn: 'init' | 'track' | 'both'): IAnalyticsAdapter {
  return {
    name,
    async init() {
      if (failOn === 'init' || failOn === 'both') {
        throw new Error(`${name}: init failed (simulated)`);
      }
    },
    async track(_event: TrackingEvent) {
      if (failOn === 'track' || failOn === 'both') {
        throw new Error(`${name}: track failed (simulated)`);
      }
    },
  };
}

// ─── Core Facade behavior ─────────────────────────────────────────────────────

describe('AnalyticsFacade — core pattern behavior', () => {
  it('dispatches a tracked event to ALL registered adapters', async () => {
    const ga4 = createMockAdapter('GA4');
    const meta = createMockAdapter('Meta');
    const gtm = createMockAdapter('GTM');

    const facade = new AnalyticsFacade();
    facade.register(ga4).register(meta).register(gtm);
    await facade.init();

    const event: TrackingEvent = { name: 'page_view', payload: { path: '/', title: 'Home' } };
    await facade.track(event);

    expect(ga4.trackedEvents).toHaveLength(1);
    expect(meta.trackedEvents).toHaveLength(1);
    expect(gtm.trackedEvents).toHaveLength(1);
    expect(ga4.trackedEvents[0]).toEqual(event);
    expect(meta.trackedEvents[0]).toEqual(event);
    expect(gtm.trackedEvents[0]).toEqual(event);
  });

  it('initializes all adapters on init()', async () => {
    const ga4 = createMockAdapter('GA4');
    const meta = createMockAdapter('Meta');

    const facade = new AnalyticsFacade();
    facade.register(ga4).register(meta);
    await facade.init();

    expect(ga4.initCalls).toBe(1);
    expect(meta.initCalls).toBe(1);
  });

  it('supports chained register() calls', async () => {
    const facade = new AnalyticsFacade();
    const a = createMockAdapter('A');
    const b = createMockAdapter('B');
    const c = createMockAdapter('C');

    facade.register(a).register(b).register(c);
    expect(facade.getRegisteredAdapters()).toEqual(['A', 'B', 'C']);
  });

  it('reports isInitialized() correctly', async () => {
    const facade = new AnalyticsFacade();
    facade.register(createMockAdapter('A'));

    expect(facade.isInitialized()).toBe(false);
    await facade.init();
    expect(facade.isInitialized()).toBe(true);
  });
});

// ─── Pre-init event queue ─────────────────────────────────────────────────────

describe('AnalyticsFacade — pre-init event queue', () => {
  it('queues events fired before init() and replays them after initialization', async () => {
    const adapter = createMockAdapter('GA4', 20);
    const facade = new AnalyticsFacade();
    facade.register(adapter);

    // Fire event BEFORE awaiting init
    const event: TrackingEvent = { name: 'page_view', payload: { path: '/early', title: 'Early' } };
    const earlyTrackPromise = facade.track(event);

    // Now init
    await facade.init();
    await earlyTrackPromise;

    expect(adapter.trackedEvents).toHaveLength(1);
    expect(adapter.trackedEvents[0]).toEqual(event);
  });

  it('replays multiple queued events in order', async () => {
    const adapter = createMockAdapter('GA4', 10);
    const facade = new AnalyticsFacade();
    facade.register(adapter);

    const e1: TrackingEvent = { name: 'page_view', payload: { path: '/', title: 'Home' } };
    const e2: TrackingEvent = { name: 'add_to_cart', payload: { productId: 'P1', name: 'Book', price: 100 } };
    const e3: TrackingEvent = { name: 'begin_checkout', payload: { cartValue: 100, itemCount: 1 } };

    // Fire all three before init resolves
    const p1 = facade.track(e1);
    const p2 = facade.track(e2);
    const p3 = facade.track(e3);

    await facade.init();
    await Promise.all([p1, p2, p3]);

    expect(adapter.trackedEvents).toHaveLength(3);
    expect(adapter.trackedEvents[0]?.name).toBe('page_view');
    expect(adapter.trackedEvents[1]?.name).toBe('add_to_cart');
    expect(adapter.trackedEvents[2]?.name).toBe('begin_checkout');
  });

  it('does not queue events fired after init() resolves', async () => {
    const adapter = createMockAdapter('GA4');
    const facade = new AnalyticsFacade();
    facade.register(adapter);

    await facade.init();

    // This should dispatch directly, not queue
    await facade.track({ name: 'sign_up', payload: { method: 'email' } });

    expect(adapter.trackedEvents).toHaveLength(1);
    expect(adapter.trackedEvents[0]?.name).toBe('sign_up');
  });
});

// ─── Error isolation ──────────────────────────────────────────────────────────

describe('AnalyticsFacade — error isolation', () => {
  it('one adapter init() failure does not prevent other adapters from initializing', async () => {
    const good1 = createMockAdapter('GA4');
    const broken = createFailingAdapter('BrokenPixel', 'init');
    const good2 = createMockAdapter('GTM');

    const facade = new AnalyticsFacade();
    facade.register(good1).register(broken).register(good2);

    // Should NOT throw even though BrokenPixel init fails
    await expect(facade.init()).resolves.toBeUndefined();

    // good adapters were still initialized
    expect(good1.initCalls).toBe(1);
    expect(good2.initCalls).toBe(1);
  });

  it('one adapter track() failure does not prevent event delivery to other adapters', async () => {
    const good = createMockAdapter('GA4');
    const broken = createFailingAdapter('BrokenPixel', 'track');
    const alsoGood = createMockAdapter('GTM');

    const facade = new AnalyticsFacade();
    facade.register(good).register(broken).register(alsoGood);
    await facade.init();

    // Should NOT throw
    const event: TrackingEvent = { name: 'purchase', payload: { orderId: 'O1', value: 100, currency: 'TWD' } };
    await expect(facade.track(event)).resolves.toBeUndefined();

    // Good adapters received the event despite broken one throwing
    expect(good.trackedEvents).toHaveLength(1);
    expect(alsoGood.trackedEvents).toHaveLength(1);
  });

  it('init() is idempotent — calling twice does not double-initialize adapters', async () => {
    const adapter = createMockAdapter('GA4');
    const facade = new AnalyticsFacade();
    facade.register(adapter);

    await facade.init();
    await facade.init(); // second call

    expect(adapter.initCalls).toBe(1); // still only 1
  });
});

// ─── Discriminated union type safety ─────────────────────────────────────────

describe('TrackingEvent discriminated union', () => {
  it('each event name has the correct payload shape', async () => {
    const adapter = createMockAdapter('GA4');
    const facade = new AnalyticsFacade();
    facade.register(adapter);
    await facade.init();

    const events: TrackingEvent[] = [
      { name: 'page_view',      payload: { path: '/test', title: 'Test' } },
      { name: 'purchase',       payload: { orderId: 'O1', value: 999, currency: 'TWD' } },
      { name: 'add_to_cart',    payload: { productId: 'P1', name: 'Item', price: 100 } },
      { name: 'begin_checkout', payload: { cartValue: 100, itemCount: 1 } },
      { name: 'sign_up',        payload: { method: 'email' } },
    ];

    for (const event of events) {
      await facade.track(event);
    }

    expect(adapter.trackedEvents).toHaveLength(events.length);
    for (let i = 0; i < events.length; i++) {
      expect(adapter.trackedEvents[i]?.name).toBe(events[i]?.name);
    }
  });
});

// ─── Extensibility: add a new adapter ────────────────────────────────────────

describe('Extensibility — adding a new adapter without changing the facade', () => {
  it('a new AmplitudeAdapter integrates with zero changes to AnalyticsFacade', async () => {
    // Concrete new adapter: AmplitudeTracker
    // This proves the facade is open for extension — we add a NEW adapter without
    // touching AnalyticsFacade, GA4Tracker, MetaPixelTracker, or GTMTracker
    class AmplitudeTracker implements IAnalyticsAdapter {
      readonly name = 'Amplitude';
      readonly trackedEvents: TrackingEvent[] = [];

      async init(): Promise<void> {
        // Simulate Amplitude SDK initialization
      }

      async track(event: TrackingEvent): Promise<void> {
        // Amplitude uses its own event format: amplitude.track(eventName, properties)
        this.trackedEvents.push(event);
      }
    }

    const amplitude = new AmplitudeTracker();
    const ga4 = createMockAdapter('GA4');

    const facade = new AnalyticsFacade();
    facade.register(ga4).register(amplitude);
    await facade.init();

    await facade.track({ name: 'sign_up', payload: { method: 'google' } });

    // Both original and new adapter received the event
    expect(ga4.trackedEvents).toHaveLength(1);
    expect(amplitude.trackedEvents).toHaveLength(1);
    expect(amplitude.trackedEvents[0]?.name).toBe('sign_up');

    // Adapters list includes the new one
    expect(facade.getRegisteredAdapters()).toContain('Amplitude');
  });
});

// ─── Functional variant ───────────────────────────────────────────────────────

describe('createAnalyticsFacade — functional variant', () => {
  it('behaves identically to the class variant', async () => {
    const trackedEvents: TrackingEvent[] = [];

    const mockAdapter: IAnalyticsAdapter = {
      name: 'MockAdapter',
      async init() {},
      async track(event) { trackedEvents.push(event); },
    };

    const analytics = createAnalyticsFacade();
    analytics.register(mockAdapter);
    await analytics.init();

    await analytics.track({ name: 'purchase', payload: { orderId: 'O2', value: 500, currency: 'USD' } });

    expect(trackedEvents).toHaveLength(1);
    expect(trackedEvents[0]?.name).toBe('purchase');
  });

  it('supports pre-init queuing in the functional variant', async () => {
    const trackedEvents: TrackingEvent[] = [];

    const slowAdapter: IAnalyticsAdapter = {
      name: 'SlowAdapter',
      async init() {
        await new Promise(r => setTimeout(r, 15));
      },
      async track(event) { trackedEvents.push(event); },
    };

    const analytics = createAnalyticsFacade();
    analytics.register(slowAdapter);

    // Fire before init resolves
    const early = analytics.track({ name: 'page_view', payload: { path: '/fn', title: 'FN' } });
    await analytics.init();
    await early;

    expect(trackedEvents).toHaveLength(1);
    expect(trackedEvents[0]?.name).toBe('page_view');
  });
});

// ─── Concrete adapters smoke test ─────────────────────────────────────────────

describe('Concrete adapters — smoke tests', () => {
  it('GA4Tracker initializes and tracks without throwing', async () => {
    const ga4 = new GA4Tracker('G-TEST1234');
    await expect(ga4.init()).resolves.toBeUndefined();
    await expect(ga4.track({ name: 'page_view', payload: { path: '/', title: 'Home' } })).resolves.toBeUndefined();
  });

  it('MetaPixelTracker initializes and tracks without throwing', async () => {
    const meta = new MetaPixelTracker('1234567890');
    await expect(meta.init()).resolves.toBeUndefined();
    await expect(meta.track({ name: 'purchase', payload: { orderId: 'O1', value: 100, currency: 'TWD' } })).resolves.toBeUndefined();
  });

  it('GTMTracker initializes and tracks without throwing', async () => {
    const gtm = new GTMTracker('GTM-TEST99');
    await expect(gtm.init()).resolves.toBeUndefined();
    await expect(gtm.track({ name: 'add_to_cart', payload: { productId: 'P1', name: 'Book', price: 299 } })).resolves.toBeUndefined();
  });

  it('all three adapters work together via the facade', async () => {
    const facade = new AnalyticsFacade();
    facade
      .register(new GA4Tracker('G-COMBINED'))
      .register(new MetaPixelTracker('999888777'))
      .register(new GTMTracker('GTM-COMBINED'));

    await facade.init();

    await expect(facade.track({
      name: 'begin_checkout',
      payload: { cartValue: 2500, itemCount: 5 },
    })).resolves.toBeUndefined();
  });
});
