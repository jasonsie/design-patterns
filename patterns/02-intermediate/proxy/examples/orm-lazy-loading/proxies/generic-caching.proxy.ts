/**
 * createCachingProxy — re-exported from core with scenario-specific documentation.
 *
 * Behaviour recap (JS Proxy API / Functional Proxy):
 *   - Generic: works on any object without requiring a shared interface.
 *   - Uses a JavaScript `Proxy` `get` trap to intercept all method accesses.
 *   - Only wraps functions that return Promises; plain properties pass through.
 *   - Cache key is `"methodName:[args]"` — results keyed per unique argument set.
 *   - Caller supplies the cache Map, enabling sharing across multiple wrapped objects.
 *
 * Trade-off vs class-based proxies:
 *   - Pro: zero interface coupling, works on any object.
 *   - Con: no IDE type narrowing on the intercepted methods; harder to trace.
 */

export { createCachingProxy } from '../../../src/proxy.js';
