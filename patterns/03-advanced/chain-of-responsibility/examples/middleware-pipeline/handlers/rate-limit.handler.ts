/**
 * Rate Limit Handler — ConcreteHandler #2
 *
 * Tracks requests per IP address in a rolling time window.
 * If the IP exceeds the configured threshold, short-circuits with 429.
 * Otherwise passes the request to the next handler.
 */

export { RateLimitHandler } from '../../../src/chain-of-responsibility.js';
