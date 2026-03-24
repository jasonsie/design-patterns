/**
 * utils/index.ts — Analytics utility functions.
 *
 * Pure helper functions used by adapters and the demo entry point.
 * No side effects, no vendor dependencies, fully unit-testable.
 */

import type { AnalyticsEvent } from '../types/index.js';

// ─── Event utilities ──────────────────────────────────────────────────────────

/**
 * normalizeEvent — ensures event names are lowercase and use underscores.
 *
 * Protects against accidental mixed-case or hyphenated event names coming
 * from the application layer before they reach vendor adapters.
 */
export function normalizeEventName(name: string): string {
  return name.toLowerCase().replace(/-/g, '_').trim();
}

/**
 * sanitizeProperties — strips null, undefined, and empty-string values from
 * a properties object before sending to vendors.
 *
 * Many vendor SDKs behave unexpectedly when they receive null values — this
 * ensures only meaningful data is forwarded.
 */
export function sanitizeProperties(
  props: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(props).filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    ),
  );
}

/**
 * formatUserId — hashes or anonymizes a user ID for privacy compliance.
 *
 * In production this would apply a SHA-256 hash or call a PII-stripping
 * service. Here we demonstrate the intent: never send raw user IDs to vendors.
 */
export function formatUserId(rawId: string): string {
  // Simulate anonymization: prefix + last 4 chars only
  if (rawId.length <= 4) return `usr_****`;
  return `usr_****${rawId.slice(-4)}`;
}

/**
 * formatCurrency — formats a numeric amount for vendor payloads.
 *
 * Rounds to 2 decimal places and ensures the value is non-negative.
 */
export function formatCurrency(amount: number): number {
  return Math.max(0, Math.round(amount * 100) / 100);
}

/**
 * buildEventSummary — returns a human-readable one-line summary of an event.
 *
 * Used for logging and debugging — surfaces key payload fields without
 * printing the full object.
 */
export function buildEventSummary(event: AnalyticsEvent): string {
  switch (event.name) {
    case 'page_view':
      return `page_view: path="${event.payload.path}"`;
    case 'purchase':
      return `purchase: orderId="${event.payload.orderId}" value=${event.payload.value} ${event.payload.currency}`;
    case 'add_to_cart':
      return `add_to_cart: productId="${event.payload.productId}" price=${event.payload.price}`;
    case 'begin_checkout':
      return `begin_checkout: cartValue=${event.payload.cartValue} items=${event.payload.itemCount}`;
    case 'sign_up':
      return `sign_up: method="${event.payload.method}"`;
    case 'search':
      return `search: query="${event.payload.query}" results=${event.payload.resultCount}`;
  }
}

/**
 * isCurrencySupported — validates that a currency code is in the supported set.
 *
 * Prevents sending unsupported currencies to vendors that would silently
 * reject or mishandle the event.
 */
const SUPPORTED_CURRENCIES = new Set(['USD', 'EUR', 'GBP', 'JPY', 'TWD', 'AUD', 'CAD']);

export function isCurrencySupported(currency: string): boolean {
  return SUPPORTED_CURRENCIES.has(currency.toUpperCase());
}
