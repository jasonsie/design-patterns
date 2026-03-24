/**
 * CachingUserProxy — re-exported from core with scenario-specific documentation.
 *
 * Behaviour recap (Caching Proxy):
 *   - Wraps an already-resolved User (real subject or another proxy).
 *   - Calls the underlying `getPosts()` at most once per cache lifecycle.
 *   - `invalidateCache()` clears the stored result; the next `getPosts()` call
 *     will forward to the subject again (e.g. after a new post is published).
 *   - `fetchCount` property records how many real subject calls have been made.
 */

export { CachingUserProxy } from '../../../src/proxy.js';
