/**
 * LazyUserProxy — re-exported from core with scenario-specific documentation.
 *
 * This file exists so the proxies/ folder is the single import surface for
 * all proxy types used in this scenario. It does not add logic — the canonical
 * implementation lives in src/proxy.ts.
 *
 * Behaviour recap (Virtual Proxy):
 *   - Created with raw user fields (id, name, email) + a repository reference.
 *   - `name`, `id`, `email` are available immediately — no DB call needed.
 *   - `getPosts()` is deferred until the first call; subsequent calls return
 *     the internally cached result (still no extra DB query).
 *   - Multiple concurrent first-calls share one in-flight Promise.
 */

export { LazyUserProxy } from '../../../src/proxy.js';
