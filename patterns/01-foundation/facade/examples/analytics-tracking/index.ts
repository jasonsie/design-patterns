// Problem: GA4, Meta Pixel, and GTM each have different APIs — business code must not know which vendors are integrated

/**
 * Facade Pattern — Analytics Tracking Example
 *
 * This file is the entry point for the production-style example.
 * It demonstrates how AnalyticsFacadeService acts as the ONLY interface
 * the business logic (e-commerce checkout) ever touches.
 *
 * The business logic:
 *   - DOES call: analytics.track({ name: '...', payload: {...} })
 *   - NEVER imports: GA4Adapter, MetaPixelAdapter, GtmAdapter
 *   - NEVER calls: gtag(), fbq(), dataLayer.push()
 *   - NEVER knows: how many vendors exist, what format each expects
 *
 * Run: npx tsx patterns/facade/examples/analytics-tracking/index.ts
 */

import { AnalyticsFacadeService } from './services/index.js';
import { buildEventSummary, formatCurrency, isCurrencySupported } from './utils/index.js';
import type { AnalyticsEvent } from './types/index.js';

// ─── Vendor configuration ─────────────────────────────────────────────────────
// In a real app these would come from environment variables.
// The facade hides these details — business logic never sees them.

const ANALYTICS_CONFIG = {
  ga4MeasurementId: 'G-SHOP1234',
  metaPixelId: '9876543210',
  gtmContainerId: 'GTM-SHOP99',
} as const;

// ─── Simulated e-commerce checkout flow ───────────────────────────────────────
// This represents a realistic multi-step checkout: browse → cart → checkout → purchase.
// Every tracking call goes through the facade — no vendor API is ever referenced.

async function runCheckoutFlow(analytics: AnalyticsFacadeService): Promise<void> {
  console.log('\n━━━ Scene 4: E-commerce checkout flow ━━━');
  console.log('(Business logic only calls facade.track() — never touches vendor APIs directly)\n');

  // Step 1: User lands on the product page
  const pageViewEvent: AnalyticsEvent = {
    name: 'page_view',
    payload: {
      path: '/products/typescript-handbook',
      title: 'TypeScript Handbook — TechBooks',
      referrer: 'https://www.google.com',
    },
  };
  console.log(`> Business logic: analytics.track(${buildEventSummary(pageViewEvent)})`);
  await analytics.track(pageViewEvent);

  // Step 2: User adds item to cart
  const addToCartEvent: AnalyticsEvent = {
    name: 'add_to_cart',
    payload: {
      productId: 'SKU-TS-HANDBOOK-001',
      name: 'TypeScript Handbook',
      price: formatCurrency(599),
      quantity: 2,
    },
  };
  console.log(`\n> Business logic: analytics.track(${buildEventSummary(addToCartEvent)})`);
  await analytics.track(addToCartEvent);

  // Step 3: User begins checkout
  const beginCheckoutEvent: AnalyticsEvent = {
    name: 'begin_checkout',
    payload: {
      cartValue: formatCurrency(1198),
      itemCount: 2,
      couponCode: 'LEARN20',
    },
  };
  console.log(`\n> Business logic: analytics.track(${buildEventSummary(beginCheckoutEvent)})`);
  await analytics.track(beginCheckoutEvent);

  // Step 4: Purchase completes
  const currency = 'TWD';
  if (!isCurrencySupported(currency)) {
    console.warn(`[checkout] Unsupported currency: ${currency}`);
  }

  const purchaseEvent: AnalyticsEvent = {
    name: 'purchase',
    payload: {
      orderId: 'ORD-20240315-7291',
      value: formatCurrency(958.4), // after 20% coupon
      currency,
      items: [
        {
          productId: 'SKU-TS-HANDBOOK-001',
          name: 'TypeScript Handbook',
          price: formatCurrency(599),
          quantity: 2,
        },
      ],
    },
  };
  console.log(`\n> Business logic: analytics.track(${buildEventSummary(purchaseEvent)})`);
  await analytics.track(purchaseEvent);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  Facade Pattern — Analytics Tracking (production-style example)');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('\nVendors in use: GA4, Meta Pixel, GTM');
  console.log('Business code sees: AnalyticsFacadeService only\n');

  // ─── Scene 1: Initialize the facade with all 3 vendors ───────────────────
  console.log('━━━ Scene 1: Initialize the facade with all 3 vendors ━━━');
  console.log('Business code creates ONE object and calls init() — no vendor knowledge needed.\n');

  const analytics = new AnalyticsFacadeService(ANALYTICS_CONFIG);

  // ─── Scene 2: Track a page view before init() resolves ───────────────────
  // This demonstrates the pre-init queue — events are never silently dropped.
  console.log('━━━ Scene 2: Track a page view BEFORE init() resolves ━━━');
  console.log('Event fires before init completes — facade queues it, replays after init.\n');

  const earlyPageView: AnalyticsEvent = {
    name: 'page_view',
    payload: { path: '/', title: 'TechBooks — Home' },
  };
  console.log(`> analytics.track(${buildEventSummary(earlyPageView)}) — called before init()\n`);
  const earlyTrackPromise = analytics.track(earlyPageView);

  // Now initialize — all 3 adapters start in parallel
  await analytics.init();
  await earlyTrackPromise; // queued event was replayed during init drain

  console.log('\n[Facade status after init]');
  console.log(`  Status: ${analytics.getStatus()}`);
  analytics.getAdapterStatuses().forEach(s => {
    console.log(`  ${s.name}: ${s.status}${s.error ? ` (${s.error})` : ''}`);
  });

  // ─── Scene 3: Track a purchase event (all vendors fire with different formats) ─
  console.log('\n━━━ Scene 3: Track a purchase — same call, 3 different vendor formats ━━━');
  console.log('One analytics.track() call → GA4 uses gtag(), Meta uses fbq(), GTM uses dataLayer.push()\n');

  const purchaseEvent: AnalyticsEvent = {
    name: 'purchase',
    payload: {
      orderId: 'ORD-20240315-0001',
      value: formatCurrency(2999.99),
      currency: 'TWD',
      items: [
        {
          productId: 'SKU-DESIGN-PATTERNS',
          name: 'Design Patterns: Elements of Reusable OO Software',
          price: formatCurrency(1499.99),
          quantity: 1,
        },
        {
          productId: 'SKU-CLEAN-CODE',
          name: 'Clean Code',
          price: formatCurrency(1500),
          quantity: 1,
        },
      ],
    },
  };

  console.log(`> analytics.track(${buildEventSummary(purchaseEvent)})\n`);
  await analytics.track(purchaseEvent);

  // ─── Scene 4: Full e-commerce checkout flow ───────────────────────────────
  await runCheckoutFlow(analytics);

  // ─── Summary ─────────────────────────────────────────────────────────────
  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log('  KEY INSIGHT — Facade Pattern');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('\nThe business logic (checkout flow) called analytics.track() throughout.');
  console.log(`It NEVER imported: GA4Adapter, MetaPixelAdapter, GtmAdapter`);
  console.log(`It NEVER called:   gtag(), fbq(), dataLayer.push()`);
  console.log(`It NEVER knew:     which vendors are active, how many, or their formats`);
  console.log(`\nRegistered adapters: ${analytics.getAdapterNames().join(', ')}`);
  console.log('\nTo swap a vendor: change one line in AnalyticsFacadeService constructor.');
  console.log('Business code does not change.');
  console.log('\nTo add a vendor: implement AnalyticsAdapter, add it to the service.');
  console.log('Business code does not change.');
  console.log('\nGoF: "Provide a unified interface to a set of interfaces in a subsystem."');
  console.log('     That unified interface is AnalyticsFacadeService.track().\n');
}

main().catch(console.error);
