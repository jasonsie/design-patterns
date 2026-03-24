/**
 * gtm.adapter.ts — Google Tag Manager vendor adapter (production-style).
 *
 * Wraps the GTMTracker subsystem class from src/facade.ts and adds:
 *   - Support for the extended AnalyticsEvent type (includes search, richer payloads)
 *   - GTM uses dataLayer.push() — a flat object model
 *   - Downstream tags in GTM's web UI react to `event` field values
 *   - Never throws — all errors are caught and logged internally
 */

import type { AnalyticsAdapter, AnalyticsEvent } from '../types/index.js';
import { simulateScriptLoad } from '../../../src/facade.js';

export class GtmAdapter implements AnalyticsAdapter {
  readonly name = 'Google Tag Manager';
  private initialized = false;

  constructor(private readonly containerId: string) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    // Simulate loading gtm.js and pushing the initialization event
    await simulateScriptLoad(`gtm.js?id=${this.containerId}`, 60);
    console.log(`  [GTM] Loaded gtm.js | dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })`);
    this.initialized = true;
  }

  async track(event: AnalyticsEvent): Promise<void> {
    try {
      this.dispatch(event);
    } catch (err) {
      console.error(`  [GTM] Error tracking '${event.name}':`, err);
    }
  }

  /**
   * Maps each AnalyticsEvent to its GTM dataLayer.push() call.
   *
   * Key differences:
   *   - Everything goes through dataLayer.push({ event: '...', ecommerce: {...} })
   *   - GTM uses camelCase event names (pageView, addToCart, beginCheckout, signUp)
   *   - Ecommerce data lives in a nested `ecommerce` key (GA4 Enhanced Ecommerce schema)
   *   - GTM itself is a container: actual tracking happens in downstream tags configured
   *     in the GTM web UI, not in code
   */
  private dispatch(event: AnalyticsEvent): void {
    switch (event.name) {
      case 'page_view':
        console.log(
          `  [GTM] dataLayer.push({ event: 'pageView', pagePath: '${event.payload.path}', pageTitle: '${event.payload.title}'${event.payload.referrer ? `, pageReferrer: '${event.payload.referrer}'` : ''} })`,
        );
        break;

      case 'purchase': {
        const items = event.payload.items
          .map(i => `{ id: '${i.productId}', name: '${i.name}', price: ${i.price}, quantity: ${i.quantity} }`)
          .join(', ');
        console.log(
          `  [GTM] dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: '${event.payload.orderId}', value: ${event.payload.value}, currency: '${event.payload.currency}', items: [${items}] } })`,
        );
        break;
      }

      case 'add_to_cart':
        console.log(
          `  [GTM] dataLayer.push({ event: 'addToCart', ecommerce: { items: [{ id: '${event.payload.productId}', name: '${event.payload.name}', price: ${event.payload.price}, quantity: ${event.payload.quantity} }] } })`,
        );
        break;

      case 'begin_checkout':
        console.log(
          `  [GTM] dataLayer.push({ event: 'beginCheckout', ecommerce: { value: ${event.payload.cartValue}, items_count: ${event.payload.itemCount}${event.payload.couponCode ? `, coupon: '${event.payload.couponCode}'` : ''} } })`,
        );
        break;

      case 'sign_up':
        console.log(
          `  [GTM] dataLayer.push({ event: 'signUp', method: '${event.payload.method}' })`,
        );
        break;

      case 'search':
        console.log(
          `  [GTM] dataLayer.push({ event: 'siteSearch', searchTerm: '${event.payload.query}', searchResultCount: ${event.payload.resultCount} })`,
        );
        break;
    }
  }
}
