/**
 * adapters/index.ts — re-exports all concrete adapter implementations.
 *
 * Consumers import from here, not from individual adapter files.
 * This makes swapping adapters a single-import change at the injection site.
 */

export { FetchAdapter } from './fetch.adapter.js';
export { AxiosLegacyAdapter } from './axios-legacy.adapter.js';
export { AxiosNativeClient } from './axios-native.client.js';
export { KyLikeAdapter, createKyInstance } from './ky-like.adapter.js';
