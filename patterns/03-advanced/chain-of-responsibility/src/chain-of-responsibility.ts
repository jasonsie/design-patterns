/**
 * Chain of Responsibility Pattern — Express-like Middleware Pipeline
 *
 * Intent (GoF): Avoid coupling the sender of a request to its receiver by giving
 * more than one object a chance to handle the request. Chain the receiving objects
 * and pass the request along the chain until an object handles it.
 *
 * Participants:
 *   - Handler             : interface defining setNext() and handle()
 *   - AbstractHandler     : base class implementing the chain-linking boilerplate
 *   - AuthHandler         : ConcreteHandler — validates Authorization header
 *   - RateLimitHandler    : ConcreteHandler — enforces per-IP rate limits
 *   - LoggingHandler      : ConcreteHandler — pass-through logger
 *   - ValidationHandler   : ConcreteHandler — validates request body schema
 *   - BusinessLogicHandler: ConcreteHandler — the actual endpoint logic
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

/** HTTP method subset used in this demo */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Simulated incoming HTTP request */
export interface HttpRequest {
  readonly method: HttpMethod;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: Readonly<Record<string, unknown>>;
  /** Client IP address — used by the rate limiter */
  readonly ip: string;
}

/** Simulated HTTP response */
export interface HttpResponse {
  readonly statusCode: number;
  readonly body: Readonly<Record<string, unknown>>;
}

// ─── Handler interface ────────────────────────────────────────────────────────

/**
 * Handler — the abstract interface.
 *
 * Defines the contract every concrete handler must satisfy.
 * `setNext()` returns `Handler` so handlers can be chained fluently:
 *   `auth.setNext(rateLimit).setNext(logging).setNext(validation).setNext(handler)`
 *
 * `handle()` returns `HttpResponse | null`:
 *   - Returns an `HttpResponse` if this handler short-circuits the chain (error or success)
 *   - Returns `null` if no handler in the chain processed the request
 *   - Passes to next if it calls `this.next?.handle(request)` without short-circuiting
 */
export interface Handler {
  /**
   * Set the next handler in the chain.
   * @returns The next handler — enables fluent builder chaining
   */
  setNext(handler: Handler): Handler;

  /**
   * Attempt to handle the request.
   * @returns An HttpResponse (this handler or a downstream one handled it),
   *          or null if the chain was exhausted without a handler.
   */
  handle(request: HttpRequest): HttpResponse | null;
}

// ─── Abstract base handler ────────────────────────────────────────────────────

/**
 * AbstractHandler — the default chain-linking implementation.
 *
 * Concrete handlers extend this class and only override `handle()`.
 * The boilerplate of maintaining `next` and passing the request along
 * is handled here so ConcreteHandlers focus purely on their own logic.
 *
 * Calling `super.handle(request)` inside a ConcreteHandler passes the
 * request to the next handler in the chain.
 */
export abstract class AbstractHandler implements Handler {
  private next: Handler | null = null;

  /** @inheritdoc */
  setNext(handler: Handler): Handler {
    this.next = handler;
    return handler; // return next for fluent chaining
  }

  /**
   * Default pass-through: delegate to next handler, or return null if chain ends.
   * ConcreteHandlers call `super.handle(request)` to pass control downstream.
   */
  handle(request: HttpRequest): HttpResponse | null {
    return this.next ? this.next.handle(request) : null;
  }
}

// ─── ConcreteHandler 1: Authentication ────────────────────────────────────────

/**
 * AuthHandler — ConcreteHandler.
 *
 * Validates the `Authorization` header. If missing or invalid, short-circuits
 * the chain with a 401 Unauthorized response. If valid, passes to the next handler.
 *
 * This is the first gate in the pipeline — unauthenticated requests never
 * reach rate limiting, logging, validation, or business logic.
 */
export class AuthHandler extends AbstractHandler {
  private readonly validTokens: ReadonlySet<string>;

  /**
   * @param validTokens - Set of accepted Bearer tokens (in production: verify JWTs)
   */
  constructor(validTokens: string[] = ['secret-token-123']) {
    super();
    this.validTokens = new Set(validTokens);
  }

  handle(request: HttpRequest): HttpResponse | null {
    const authHeader = request.headers['authorization'] ?? request.headers['Authorization'];

    if (!authHeader) {
      console.log('[AuthHandler] ✗ Missing Authorization header → 401');
      return {
        statusCode: 401,
        body: { error: 'Unauthorized', message: 'Authorization header is required' },
      };
    }

    const [scheme, token] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !token || !this.validTokens.has(token)) {
      console.log(`[AuthHandler] ✗ Invalid token "${token}" → 401`);
      return {
        statusCode: 401,
        body: { error: 'Unauthorized', message: 'Invalid or expired Bearer token' },
      };
    }

    console.log(`[AuthHandler] ✓ Authenticated (token: ${token.slice(0, 4)}…)`);
    return super.handle(request); // pass to next handler
  }
}

// ─── ConcreteHandler 2: Rate Limiting ─────────────────────────────────────────

/**
 * RateLimitHandler — ConcreteHandler.
 *
 * Tracks the number of requests per IP address within a rolling time window.
 * If the IP has exceeded the allowed request count, short-circuits with 429.
 * Otherwise passes to the next handler.
 */
export class RateLimitHandler extends AbstractHandler {
  /** Map from IP address to [requestCount, windowStartMs] */
  private readonly requestCounts = new Map<string, { count: number; windowStart: number }>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  /**
   * @param maxRequests - Maximum requests allowed per IP per window
   * @param windowMs    - Duration of the rolling window in milliseconds
   */
  constructor(maxRequests = 100, windowMs = 60_000) {
    super();
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  handle(request: HttpRequest): HttpResponse | null {
    const now = Date.now();
    const record = this.requestCounts.get(request.ip);

    if (!record || now - record.windowStart > this.windowMs) {
      // New IP or window expired — reset counter
      this.requestCounts.set(request.ip, { count: 1, windowStart: now });
    } else {
      record.count++;
    }

    const current = this.requestCounts.get(request.ip)!;

    if (current.count > this.maxRequests) {
      console.log(`[RateLimitHandler] ✗ IP ${request.ip} exceeded ${this.maxRequests} req/window → 429`);
      return {
        statusCode: 429,
        body: {
          error: 'Too Many Requests',
          message: `Rate limit of ${this.maxRequests} requests per ${this.windowMs}ms exceeded`,
          retryAfter: Math.ceil((current.windowStart + this.windowMs - now) / 1000),
        },
      };
    }

    console.log(`[RateLimitHandler] ✓ IP ${request.ip} — ${current.count}/${this.maxRequests} requests`);
    return super.handle(request);
  }

  /** Reset the counter for a given IP (useful in tests) */
  resetIp(ip: string): void {
    this.requestCounts.delete(ip);
  }
}

// ─── ConcreteHandler 3: Logging ───────────────────────────────────────────────

/**
 * LoggingHandler — ConcreteHandler.
 *
 * A pure pass-through handler: it logs the incoming request and the outgoing
 * response, then passes to the next handler. It never short-circuits the chain.
 *
 * This is the pattern for cross-cutting concerns that must not gate the request.
 * The log is produced both before (request in) and after (response out) the rest
 * of the chain runs, so it captures the full round-trip.
 */
export class LoggingHandler extends AbstractHandler {
  private requestCount = 0;

  handle(request: HttpRequest): HttpResponse | null {
    const id = ++this.requestCount;
    const start = Date.now();

    console.log(`[LoggingHandler] → #${id} ${request.method} ${request.path} from ${request.ip}`);

    const response = super.handle(request); // pass down the chain

    const elapsed = Date.now() - start;
    const status = response?.statusCode ?? 'no response';
    console.log(`[LoggingHandler] ← #${id} status=${status} (${elapsed}ms)`);

    return response;
  }

  /** Return how many requests have been logged */
  getRequestCount(): number {
    return this.requestCount;
  }
}

// ─── ConcreteHandler 4: Validation ───────────────────────────────────────────

/**
 * ValidationHandler — ConcreteHandler.
 *
 * Validates the request body against required fields. If any required field
 * is missing, short-circuits with 400 Bad Request. Otherwise passes to next.
 *
 * In production this would use a schema library (Zod, Joi, etc.).
 * Here we validate a simple required-fields contract.
 */
export class ValidationHandler extends AbstractHandler {
  private readonly requiredFields: readonly string[];

  /**
   * @param requiredFields - Field names that must be present in request.body
   */
  constructor(requiredFields: string[] = []) {
    super();
    this.requiredFields = [...requiredFields];
  }

  handle(request: HttpRequest): HttpResponse | null {
    if (this.requiredFields.length === 0) {
      // No schema configured — pass through
      console.log('[ValidationHandler] ✓ No schema (pass-through)');
      return super.handle(request);
    }

    if (!request.body) {
      console.log('[ValidationHandler] ✗ Missing request body → 400');
      return {
        statusCode: 400,
        body: {
          error: 'Bad Request',
          message: 'Request body is required',
          missingFields: this.requiredFields,
        },
      };
    }

    const missingFields = this.requiredFields.filter(f => !(f in request.body!));

    if (missingFields.length > 0) {
      console.log(`[ValidationHandler] ✗ Missing fields: ${missingFields.join(', ')} → 400`);
      return {
        statusCode: 400,
        body: {
          error: 'Bad Request',
          message: 'Required fields missing from request body',
          missingFields,
        },
      };
    }

    console.log('[ValidationHandler] ✓ Body valid');
    return super.handle(request);
  }
}

// ─── ConcreteHandler 5: Business Logic ───────────────────────────────────────

/**
 * BusinessLogicHandler — ConcreteHandler.
 *
 * The terminal handler in the chain — the actual endpoint logic.
 * By the time a request reaches here, it has passed auth, rate limiting,
 * logging, and validation. This handler always produces a response.
 *
 * It does not call `super.handle()` because it is the final handler;
 * it is responsible for always returning a non-null response.
 */
export class BusinessLogicHandler extends AbstractHandler {
  private readonly handlerName: string;
  private readonly logic: (request: HttpRequest) => HttpResponse;

  /**
   * @param handlerName - Name used in logs
   * @param logic       - The actual business logic function
   */
  constructor(
    handlerName: string,
    logic: (request: HttpRequest) => HttpResponse,
  ) {
    super();
    this.handlerName = handlerName;
    this.logic = logic;
  }

  handle(request: HttpRequest): HttpResponse | null {
    console.log(`[BusinessLogicHandler:${this.handlerName}] Processing ${request.method} ${request.path}`);
    const response = this.logic(request);
    console.log(`[BusinessLogicHandler:${this.handlerName}] Responding with ${response.statusCode}`);
    return response;
  }
}

// ─── Pipeline builder helper ──────────────────────────────────────────────────

/**
 * Build a linear chain from an array of handlers.
 *
 * Equivalent to manually calling `a.setNext(b).setNext(c)...`
 * but more readable when the chain is long.
 *
 * @param handlers - Ordered array of handlers (first = head of chain)
 * @returns The head of the chain (call `head.handle(request)` to dispatch)
 */
export function buildChain(handlers: Handler[]): Handler {
  if (handlers.length === 0) {
    throw new Error('buildChain: at least one handler is required');
  }
  for (let i = 0; i < handlers.length - 1; i++) {
    handlers[i].setNext(handlers[i + 1]);
  }
  return handlers[0];
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Chain of Responsibility — middleware as an array of functions.
 *
 * Each middleware receives the request and a `next` function.
 * Calling `next()` passes control to the subsequent middleware.
 * Not calling `next()` short-circuits the chain.
 *
 * This is idiomatic Koa.js / Hono.js middleware style and is arguably
 * more composable than the OOP variant for this domain.
 */
export type Middleware = (
  request: HttpRequest,
  next: () => HttpResponse | null,
) => HttpResponse | null;

/**
 * Compose an array of Middleware functions into a single dispatch function.
 * The rightmost middleware in the array runs last (closest to the handler).
 *
 * @param middlewares - Ordered array of middleware functions
 * @returns A dispatch function that runs the full pipeline for a given request
 */
export function composeMiddleware(middlewares: Middleware[]): (request: HttpRequest) => HttpResponse | null {
  return function dispatch(request: HttpRequest): HttpResponse | null {
    function runNext(index: number): HttpResponse | null {
      if (index >= middlewares.length) return null;
      const middleware = middlewares[index];
      return middleware(request, () => runNext(index + 1));
    }
    return runNext(0);
  };
}

/** Functional auth middleware — validates the Authorization header */
export function authMiddleware(validTokens: string[]): Middleware {
  const tokenSet = new Set(validTokens);
  return (request, next) => {
    const auth = request.headers['authorization'] ?? request.headers['Authorization'];
    if (!auth) {
      return { statusCode: 401, body: { error: 'Unauthorized', message: 'Missing Authorization header' } };
    }
    const [, token] = auth.split(' ');
    if (!token || !tokenSet.has(token)) {
      return { statusCode: 401, body: { error: 'Unauthorized', message: 'Invalid token' } };
    }
    console.log('[fn:auth] ✓ Authenticated');
    return next();
  };
}

/** Functional rate limit middleware */
export function rateLimitMiddleware(maxRequests: number): Middleware {
  const counts = new Map<string, number>();
  return (request, next) => {
    const count = (counts.get(request.ip) ?? 0) + 1;
    counts.set(request.ip, count);
    if (count > maxRequests) {
      return { statusCode: 429, body: { error: 'Too Many Requests', count } };
    }
    console.log(`[fn:rateLimit] ✓ ${count}/${maxRequests}`);
    return next();
  };
}

/** Functional logging middleware */
export function loggingMiddleware(): Middleware {
  return (request, next) => {
    console.log(`[fn:logging] → ${request.method} ${request.path}`);
    const response = next();
    console.log(`[fn:logging] ← ${response?.statusCode ?? 'null'}`);
    return response;
  };
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  Chain of Responsibility Demo — Middleware Pipeline');
  console.log('═══════════════════════════════════════════════════════════');

  // ── OOP Variant ──────────────────────────────────────────────────────────

  const auth = new AuthHandler(['valid-token']);
  const rateLimit = new RateLimitHandler(5, 60_000);
  const logger = new LoggingHandler();
  const validation = new ValidationHandler(['username', 'email']);
  const handler = new BusinessLogicHandler('create-user', (req) => ({
    statusCode: 201,
    body: { message: 'User created', data: req.body },
  }));

  // Build chain fluently
  auth.setNext(rateLimit).setNext(logger).setNext(validation).setNext(handler);

  const validRequest: HttpRequest = {
    method: 'POST',
    path: '/api/users',
    headers: { authorization: 'Bearer valid-token' },
    body: { username: 'alice', email: 'alice@example.com' },
    ip: '192.168.1.1',
  };

  const noAuthRequest: HttpRequest = {
    method: 'POST',
    path: '/api/users',
    headers: {},
    body: { username: 'bob' },
    ip: '192.168.1.2',
  };

  const invalidBodyRequest: HttpRequest = {
    method: 'POST',
    path: '/api/users',
    headers: { authorization: 'Bearer valid-token' },
    body: { username: 'charlie' }, // missing email
    ip: '192.168.1.3',
  };

  console.log('\n── Test 1: Valid request (all handlers pass) ────────────────');
  const r1 = auth.handle(validRequest);
  console.log('Response:', r1);

  console.log('\n── Test 2: Missing auth (chain aborts at AuthHandler) ───────');
  const r2 = auth.handle(noAuthRequest);
  console.log('Response:', r2);

  console.log('\n── Test 3: Invalid body (chain aborts at ValidationHandler) ─');
  const r3 = auth.handle(invalidBodyRequest);
  console.log('Response:', r3);

  console.log('\n── Test 4: Rate limit exceeded ──────────────────────────────');
  const tightRateLimit = new AuthHandler(['valid-token']);
  const limitOf2 = new RateLimitHandler(2, 60_000);
  tightRateLimit.setNext(limitOf2);
  for (let i = 1; i <= 3; i++) {
    const r = tightRateLimit.handle({ ...validRequest, ip: '10.0.0.1', body: undefined });
    console.log(`Request ${i}:`, r?.statusCode);
  }

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant ───────────────────────────────────────');
  const pipeline = composeMiddleware([
    loggingMiddleware(),
    authMiddleware(['valid-token']),
    rateLimitMiddleware(10),
    (req, next) => {
      // Inline handler — the terminal middleware
      console.log(`[fn:handler] Handling ${req.method} ${req.path}`);
      return { statusCode: 200, body: { message: 'OK', path: req.path } };
    },
  ]);

  const fnResult = pipeline(validRequest);
  console.log('Functional result:', fnResult);

  const fnBlocked = pipeline({ ...validRequest, headers: {} });
  console.log('Functional blocked (no auth):', fnBlocked);

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('  Key observation: each handler knows only the NEXT one.');
  console.log('  No handler knows the full pipeline — only its neighbor.');
  console.log('═══════════════════════════════════════════════════════════');
}

demo().catch(console.error);
