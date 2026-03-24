/**
 * Handlers barrel — re-exports all concrete handlers used in this example.
 *
 * OOP handlers (extend AbstractHandler):
 *   AuthHandler        — validates Bearer token (step 1)
 *   RateLimitHandler   — enforces per-IP request quota (step 2)
 *   LoggingHandler     — pass-through request/response logger (step 3)
 *
 * Additional handlers (ValidationHandler, BusinessLogicHandler) are consumed
 * directly from the pattern source via pipeline.service.ts.
 */

export { AuthHandler } from './auth.handler.js';
export { RateLimitHandler } from './rate-limit.handler.js';
export { LoggingHandler } from './logging.handler.js';
