/**
 * LoggingUserProxy — re-exported from core with scenario-specific documentation.
 *
 * Behaviour recap (Logging / Auditing Proxy):
 *   - Wraps any User (including other proxies — enables composition).
 *   - Intercepts `getPosts()` and `getSummary()` calls, records timestamps
 *     and elapsed time, and forwards to the underlying subject.
 *   - `getAuditLog()` returns an immutable copy of the recorded entries.
 *   - Client code never needs to know the proxy is there — it sees only `User`.
 */

export { LoggingUserProxy } from '../../../src/proxy.js';
