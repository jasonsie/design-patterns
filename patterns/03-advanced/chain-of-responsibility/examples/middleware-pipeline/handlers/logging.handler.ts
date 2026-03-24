/**
 * Logging Handler — ConcreteHandler #3
 *
 * A pure pass-through handler. Logs the request on the way in and the
 * response status on the way out, then always passes to the next handler.
 * Demonstrates cross-cutting concerns that must not gate the request.
 */

export { LoggingHandler } from '../../../src/chain-of-responsibility.js';
