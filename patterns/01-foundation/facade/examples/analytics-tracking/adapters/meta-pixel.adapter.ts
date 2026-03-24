/**
 * meta-pixel.adapter.ts — Meta Pixel vendor adapter (production-style).
 *
 * Wraps the MetaPixelTracker subsystem class from src/facade.ts and adds:
 *   - Support for the extended AnalyticsEvent type (includes search, richer payloads)
 *   - Meta uses PascalCase standard event names — very different from GA4's snake_case
 *   - fbq('track', ...) for standard events, fbq('trackCustom', ...) for non-standard
 *   - Never throws — all errors are caught and logged internally
 */

import type { AnalyticsAdapter, AnalyticsEvent } from '../types/index.js';
import { simulateScriptLoad } from '../../../src/facade.js';

export class MetaPixelAdapter implements AnalyticsAdapter {
  readonly name = 'Meta Pixel';
  private initialized = false;

  constructor(private readonly pixelId: string) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    // Simulate loading fbevents.js and calling fbq('init', pixelId)
    await simulateScriptLoad('fbevents.js', 120);
    console.log(`  [MetaPixel] Loaded fbevents.js | fbq('init', '${this.pixelId}')`);
    this.initialized = true;
  }

  async track(event: AnalyticsEvent): Promise<void> {
    try {
      this.dispatch(event);
    } catch (err) {
      console.error(`  [MetaPixel] Error tracking '${event.name}':`, err);
    }
  }

  /**
   * Maps each AnalyticsEvent to its Meta Pixel fbq() call.
   *
   * Key differences from GA4:
   *   - Standard events use PascalCase: Purchase, AddToCart, InitiateCheckout, etc.
   *   - fbq('track', ...) for Meta standard events
   *   - fbq('trackCustom', ...) for events Meta doesn't recognize (e.g. search)
   *   - Payload keys differ: content_ids[], value, currency, num_items, etc.
   */
  private dispatch(event: AnalyticsEvent): void {
    switch (event.name) {
      case 'page_view':
        // Meta auto-fires PageView on fbq('init'), but manual tracking is supported
        console.log(
          `  [MetaPixel] fbq('track', 'PageView') — path: '${event.payload.path}'`,
        );
        break;

      case 'purchase': {
        const contentIds = event.payload.items.map(i => `'${i.productId}'`).join(', ');
        console.log(
          `  [MetaPixel] fbq('track', 'Purchase', { value: ${event.payload.value}, currency: '${event.payload.currency}', content_ids: [${contentIds}], order_id: '${event.payload.orderId}' })`,
        );
        break;
      }

      case 'add_to_cart':
        console.log(
          `  [MetaPixel] fbq('track', 'AddToCart', { content_ids: ['${event.payload.productId}'], value: ${event.payload.price * event.payload.quantity}, currency: 'TWD', content_name: '${event.payload.name}' })`,
        );
        break;

      case 'begin_checkout':
        console.log(
          `  [MetaPixel] fbq('track', 'InitiateCheckout', { value: ${event.payload.cartValue}, num_items: ${event.payload.itemCount} })`,
        );
        break;

      case 'sign_up':
        console.log(
          `  [MetaPixel] fbq('track', 'CompleteRegistration', { status: true, method: '${event.payload.method}' })`,
        );
        break;

      case 'search':
        // 'Search' is a Meta standard event
        console.log(
          `  [MetaPixel] fbq('track', 'Search', { search_string: '${event.payload.query}', content_category: 'product' })`,
        );
        break;
    }
  }
}
