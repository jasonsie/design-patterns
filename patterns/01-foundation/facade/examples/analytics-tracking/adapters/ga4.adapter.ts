/**
 * ga4.adapter.ts — GA4 vendor adapter (production-style).
 *
 * Wraps the GA4Tracker subsystem class from src/facade.ts and adds:
 *   - Support for the extended AnalyticsEvent type (includes search, richer payloads)
 *   - Structured logging to show the exact gtag() call shape
 *   - Never throws — all errors are caught and logged internally
 *
 * In a real browser app this would call window.gtag() directly.
 * Here we simulate it with console output to make the demo observable.
 */

import type { AnalyticsAdapter, AnalyticsEvent } from '../types/index.js';
import { simulateScriptLoad } from '../../../src/facade.js';

export class GA4Adapter implements AnalyticsAdapter {
  readonly name = 'Google Analytics 4';
  private initialized = false;

  constructor(private readonly measurementId: string) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    // Simulate loading gtag.js and calling gtag('config', measurementId)
    await simulateScriptLoad(`gtag.js?id=${this.measurementId}`, 80);
    console.log(`  [GA4] Loaded gtag.js | config measurementId=${this.measurementId}`);
    this.initialized = true;
  }

  async track(event: AnalyticsEvent): Promise<void> {
    try {
      this.dispatch(event);
    } catch (err) {
      // Must not propagate — adapter errors are isolated by the facade
      console.error(`  [GA4] Error tracking '${event.name}':`, err);
    }
  }

  /**
   * Maps each AnalyticsEvent to its GA4 gtag() call.
   * GA4 uses snake_case event names and flat parameter objects.
   */
  private dispatch(event: AnalyticsEvent): void {
    switch (event.name) {
      case 'page_view':
        console.log(
          `  [GA4] gtag('event', 'page_view', { page_path: '${event.payload.path}', page_title: '${event.payload.title}'${event.payload.referrer ? `, page_referrer: '${event.payload.referrer}'` : ''} })`,
        );
        break;

      case 'purchase': {
        const items = event.payload.items
          .map(i => `{ item_id: '${i.productId}', item_name: '${i.name}', price: ${i.price}, quantity: ${i.quantity} }`)
          .join(', ');
        console.log(
          `  [GA4] gtag('event', 'purchase', { transaction_id: '${event.payload.orderId}', value: ${event.payload.value}, currency: '${event.payload.currency}', items: [${items}] })`,
        );
        break;
      }

      case 'add_to_cart':
        console.log(
          `  [GA4] gtag('event', 'add_to_cart', { items: [{ item_id: '${event.payload.productId}', item_name: '${event.payload.name}', price: ${event.payload.price}, quantity: ${event.payload.quantity} }] })`,
        );
        break;

      case 'begin_checkout':
        console.log(
          `  [GA4] gtag('event', 'begin_checkout', { value: ${event.payload.cartValue}, num_items: ${event.payload.itemCount}${event.payload.couponCode ? `, coupon: '${event.payload.couponCode}'` : ''} })`,
        );
        break;

      case 'sign_up':
        console.log(
          `  [GA4] gtag('event', 'sign_up', { method: '${event.payload.method}' })`,
        );
        break;

      case 'search':
        console.log(
          `  [GA4] gtag('event', 'search', { search_term: '${event.payload.query}', search_results: ${event.payload.resultCount} })`,
        );
        break;
    }
  }
}
