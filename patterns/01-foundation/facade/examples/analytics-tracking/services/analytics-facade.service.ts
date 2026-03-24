/**
 * analytics-facade.service.ts — THE FACADE (production-style service).
 *
 * AnalyticsFacadeService is the single interface the rest of the application
 * uses. It hides all vendor-specific complexity behind one clean API:
 *
 *   const analytics = new AnalyticsFacadeService(config);
 *   await analytics.init();
 *   await analytics.track({ name: 'page_view', payload: { path: '/', title: 'Home' } });
 *
 * Responsibilities:
 *   1. Construct and own the three vendor adapters (GA4, Meta Pixel, GTM)
 *   2. Initialize all adapters in parallel using Promise.allSettled (one failure
 *      never blocks the others — ad blockers, network errors, etc.)
 *   3. Queue events fired before init() resolves — no events are silently dropped
 *   4. Deliver each event to all adapters with per-adapter error isolation
 *   5. Expose diagnostic methods (status, adapter names) for debugging
 *
 * GoF: "The Facade knows which subsystem classes are responsible for a request
 *       and delegates client requests to appropriate subsystem objects."
 */

import type { AnalyticsAdapter, AnalyticsEvent, AdapterStatus, FacadeStatus } from '../types/index.js';
import { GA4Adapter } from '../adapters/ga4.adapter.js';
import { MetaPixelAdapter } from '../adapters/meta-pixel.adapter.js';
import { GtmAdapter } from '../adapters/gtm.adapter.js';

export interface AnalyticsFacadeConfig {
  readonly ga4MeasurementId: string;
  readonly metaPixelId: string;
  readonly gtmContainerId: string;
}

export class AnalyticsFacadeService {
  private readonly adapters: ReadonlyArray<AnalyticsAdapter>;
  private status: FacadeStatus = 'idle';
  private initPromise: Promise<void> | null = null;

  /** Events fired before init() resolves are buffered here and replayed after. */
  private readonly preInitQueue: AnalyticsEvent[] = [];

  /** Per-adapter init outcomes — available after init() resolves. */
  private adapterStatuses: AdapterStatus[] = [];

  constructor(config: AnalyticsFacadeConfig) {
    // The facade constructs its own adapters — callers never touch vendor classes
    this.adapters = [
      new GA4Adapter(config.ga4MeasurementId),
      new MetaPixelAdapter(config.metaPixelId),
      new GtmAdapter(config.gtmContainerId),
    ];
  }

  /**
   * Initialize all vendor adapters in parallel.
   *
   * Uses Promise.allSettled so one adapter failing (ad blocker, network error,
   * script error) does NOT prevent the others from loading successfully.
   *
   * After init, drains the pre-init event queue in order.
   * Idempotent — safe to call multiple times.
   */
  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.status = 'initializing';

    this.initPromise = (async () => {
      console.log(`\n[AnalyticsFacadeService] Initializing ${this.adapters.length} vendor adapter(s) in parallel...`);

      const results = await Promise.allSettled(
        this.adapters.map(adapter => adapter.init()),
      );

      // Record per-adapter outcome
      this.adapterStatuses = results.map((result, i) => {
        const adapter = this.adapters[i]!;
        if (result.status === 'fulfilled') {
          console.log(`[AnalyticsFacadeService]   ${adapter.name}: ready`);
          return { name: adapter.name, status: 'ok' as const };
        } else {
          const message = result.reason instanceof Error
            ? result.reason.message
            : String(result.reason);
          console.error(`[AnalyticsFacadeService]   ${adapter.name}: FAILED — ${message}`);
          return { name: adapter.name, status: 'failed' as const, error: message };
        }
      });

      this.status = 'ready';

      // Drain pre-init queue — events fired before init() resolved
      if (this.preInitQueue.length > 0) {
        console.log(`[AnalyticsFacadeService] Draining ${this.preInitQueue.length} queued event(s)...`);
        for (const event of this.preInitQueue) {
          await this.dispatchToAll(event);
        }
        this.preInitQueue.length = 0;
      }
    })();

    return this.initPromise;
  }

  /**
   * Track an analytics event across all registered adapters.
   *
   * If called before init() resolves, the event is queued and replayed after
   * initialization — no events are silently dropped.
   *
   * Per-adapter error isolation: one vendor throwing never stops delivery to others.
   */
  async track(event: AnalyticsEvent): Promise<void> {
    if (this.status !== 'ready') {
      this.preInitQueue.push(event);
      console.log(`[AnalyticsFacadeService] Queued '${event.name}' (status: ${this.status})`);
      return;
    }

    await this.dispatchToAll(event);
  }

  /** Dispatch an event to ALL adapters with per-adapter error isolation. */
  private async dispatchToAll(event: AnalyticsEvent): Promise<void> {
    await Promise.allSettled(
      this.adapters.map(async (adapter) => {
        try {
          await adapter.track(event);
        } catch (err) {
          // Defensive: adapters should catch internally, but we protect here too
          console.error(`[AnalyticsFacadeService] ${adapter.name} threw on '${event.name}':`, err);
        }
      }),
    );
  }

  /** Current facade lifecycle status. */
  getStatus(): FacadeStatus {
    return this.status;
  }

  /** Names of all registered vendor adapters. */
  getAdapterNames(): string[] {
    return this.adapters.map(a => a.name);
  }

  /** Per-adapter initialization outcomes (available after init() resolves). */
  getAdapterStatuses(): ReadonlyArray<AdapterStatus> {
    return this.adapterStatuses;
  }
}
