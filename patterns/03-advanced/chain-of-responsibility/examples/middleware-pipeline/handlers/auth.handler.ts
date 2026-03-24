/**
 * Auth Handler — ConcreteHandler #1
 *
 * Validates the Authorization Bearer token. If missing or invalid,
 * short-circuits the chain with a 401 Unauthorized response.
 * Otherwise passes the request to the next handler.
 */

export { AuthHandler } from '../../../src/chain-of-responsibility.js';
