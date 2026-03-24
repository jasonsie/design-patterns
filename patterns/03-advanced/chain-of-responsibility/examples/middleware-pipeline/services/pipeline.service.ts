/**
 * PipelineService — context / orchestration layer.
 *
 * Responsibilities:
 *   1. Build the OOP handler chain (auth → rateLimit → logging → validation → handler)
 *   2. Build the functional middleware pipeline (composeMiddleware)
 *   3. Dispatch requests through either variant and return responses
 *
 * This service is the only place that knows the full pipeline shape.
 * Individual handlers only know their immediate successor.
 */

import {
  ValidationHandler,
  BusinessLogicHandler,
  composeMiddleware,
  authMiddleware,
  rateLimitMiddleware,
  loggingMiddleware,
} from '../../../src/chain-of-responsibility.js';
import type { HttpRequest, HttpResponse } from '../types/index.js';
import { AuthHandler, RateLimitHandler, LoggingHandler } from '../handlers/index.js';

// ─── OOP pipeline ─────────────────────────────────────────────────────────────

interface OopPipeline {
  /** Head of the chain — pass requests here */
  readonly head: AuthHandler;
  /** Exposed so callers can inspect log counts */
  readonly logger: LoggingHandler;
}

/**
 * Build the full OOP middleware chain for the "create-user" endpoint.
 *
 * Chain order: AuthHandler → RateLimitHandler → LoggingHandler
 *              → ValidationHandler → BusinessLogicHandler
 *
 * @param validTokens  - Accepted Bearer tokens
 * @param maxRequests  - Per-IP rate-limit threshold (requests per window)
 * @param windowMs     - Rolling window duration in milliseconds
 */
export function buildOopPipeline(
  validTokens: string[] = ['api-key-secret'],
  maxRequests = 5,
  windowMs = 60_000,
): OopPipeline {
  const auth = new AuthHandler(validTokens);
  const rateLimit = new RateLimitHandler(maxRequests, windowMs);
  const logger = new LoggingHandler();
  const validation = new ValidationHandler(['username', 'email']);
  const businessLogic = new BusinessLogicHandler('create-user', (req) => ({
    statusCode: 201,
    body: {
      message: 'User created successfully',
      user: {
        username: (req.body as Record<string, unknown>)?.username,
        email: (req.body as Record<string, unknown>)?.email,
      },
    },
  }));

  // Fluent chain: each handler returns the next for easy chaining
  auth.setNext(rateLimit).setNext(logger).setNext(validation).setNext(businessLogic);

  return { head: auth, logger };
}

/**
 * Dispatch a single request through the OOP pipeline.
 *
 * @param pipeline - Pipeline returned by buildOopPipeline()
 * @param request  - Incoming HTTP request
 */
export function dispatchOop(pipeline: OopPipeline, request: HttpRequest): HttpResponse | null {
  return pipeline.head.handle(request);
}

// ─── Functional pipeline ──────────────────────────────────────────────────────

/**
 * Build the functional middleware pipeline.
 *
 * Uses composeMiddleware() — the Koa/Hono-style functional variant where
 * each middleware receives `(request, next)` and calls `next()` to continue.
 *
 * @param validTokens  - Accepted Bearer tokens
 * @param maxRequests  - Per-IP rate-limit threshold
 */
export function buildFunctionalPipeline(
  validTokens: string[] = ['api-key-secret'],
  maxRequests = 10,
): (request: HttpRequest) => HttpResponse | null {
  return composeMiddleware([
    loggingMiddleware(),
    authMiddleware(validTokens),
    rateLimitMiddleware(maxRequests),
    (req) => ({
      statusCode: 200,
      body: {
        message: 'Functional pipeline OK',
        method: req.method,
        path: req.path,
      },
    }),
  ]);
}
