/**
 * Proxies barrel — re-exports all proxy classes and factory functions used
 * in the orm-lazy-loading scenario.
 */

export { LazyUserProxy } from './lazy-user.proxy.js';
export { CachingUserProxy } from './caching-user.proxy.js';
export { LoggingUserProxy } from './logging-user.proxy.js';
export { createCachingProxy } from './generic-caching.proxy.js';
