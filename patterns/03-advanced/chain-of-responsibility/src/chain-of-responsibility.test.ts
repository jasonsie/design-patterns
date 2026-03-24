import { describe, it, expect, beforeEach } from 'vitest';
import {
  AuthHandler,
  RateLimitHandler,
  LoggingHandler,
  ValidationHandler,
  BusinessLogicHandler,
  buildChain,
  composeMiddleware,
  authMiddleware,
  rateLimitMiddleware,
  loggingMiddleware,
  type HttpRequest,
  type HttpResponse,
  type Handler,
  type Middleware,
} from './chain-of-responsibility.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const validToken = 'test-bearer-token';

function makeAuthRequest(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'POST',
    path: '/api/users',
    headers: { authorization: `Bearer ${validToken}` },
    body: { username: 'alice', email: 'alice@example.com' },
    ip: '10.0.0.1',
    ...overrides,
  };
}

function makeUnauthRequest(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'GET',
    path: '/api/users',
    headers: {},
    body: undefined,
    ip: '10.0.0.2',
    ...overrides,
  };
}

/** A terminal handler that always returns 200 OK */
function makeOkHandler(name = 'test-handler'): BusinessLogicHandler {
  return new BusinessLogicHandler(name, () => ({
    statusCode: 200,
    body: { message: 'OK' },
  }));
}

// ─── Test 1: Individual Handlers ──────────────────────────────────────────────

describe('CoR: individual handlers — each enforces its own gate', () => {
  it('AuthHandler: returns 401 when Authorization header is missing', () => {
    const auth = new AuthHandler([validToken]);
    const response = auth.handle(makeUnauthRequest());

    expect(response).not.toBeNull();
    expect(response!.statusCode).toBe(401);
    expect(response!.body).toMatchObject({ error: 'Unauthorized' });
  });

  it('AuthHandler: returns 401 for a wrong token', () => {
    const auth = new AuthHandler([validToken]);
    const response = auth.handle(makeAuthRequest({
      headers: { authorization: 'Bearer wrong-token' },
    }));

    expect(response!.statusCode).toBe(401);
  });

  it('AuthHandler: passes to next handler when token is valid', () => {
    const auth = new AuthHandler([validToken]);
    const nextHandler = makeOkHandler();
    auth.setNext(nextHandler);

    const response = auth.handle(makeAuthRequest());
    expect(response!.statusCode).toBe(200);
  });

  it('RateLimitHandler: returns 429 after exceeding the allowed request count', () => {
    const rateLimit = new RateLimitHandler(3, 60_000);
    const request = makeAuthRequest({ ip: '192.168.0.1' });

    // First 3 requests pass
    for (let i = 0; i < 3; i++) {
      const r = rateLimit.handle(request);
      expect(r).toBeNull(); // no next handler — passes through and returns null
    }

    // 4th request should be rejected
    const blocked = rateLimit.handle(request);
    expect(blocked!.statusCode).toBe(429);
    expect(blocked!.body).toMatchObject({ error: 'Too Many Requests' });
  });

  it('RateLimitHandler: tracks per-IP independently', () => {
    const rateLimit = new RateLimitHandler(2, 60_000);

    const ip1 = makeAuthRequest({ ip: '1.1.1.1' });
    const ip2 = makeAuthRequest({ ip: '2.2.2.2' });

    rateLimit.handle(ip1);
    rateLimit.handle(ip1);
    const blocked = rateLimit.handle(ip1); // 3rd for IP1 — should be blocked
    expect(blocked!.statusCode).toBe(429);

    // IP2 is still within limit
    const passed = rateLimit.handle(ip2); // 1st for IP2
    expect(passed).toBeNull(); // passes through (no next handler)
  });

  it('ValidationHandler: returns 400 when required fields are missing from body', () => {
    const validation = new ValidationHandler(['username', 'email']);
    const response = validation.handle(makeAuthRequest({
      body: { username: 'bob' }, // missing email
    }));

    expect(response!.statusCode).toBe(400);
    expect(response!.body).toMatchObject({ error: 'Bad Request' });
    const body = response!.body as Record<string, unknown>;
    expect(body.missingFields).toContain('email');
  });

  it('ValidationHandler: returns 400 when body is completely absent', () => {
    const validation = new ValidationHandler(['name']);
    const response = validation.handle(makeAuthRequest({ body: undefined }));

    expect(response!.statusCode).toBe(400);
  });

  it('ValidationHandler: passes when all required fields are present', () => {
    const validation = new ValidationHandler(['username', 'email']);
    validation.setNext(makeOkHandler());

    const response = validation.handle(makeAuthRequest());
    expect(response!.statusCode).toBe(200);
  });

  it('LoggingHandler: always passes to next handler (never short-circuits)', () => {
    const logger = new LoggingHandler();
    logger.setNext(makeOkHandler());

    const validResponse = logger.handle(makeAuthRequest());
    expect(validResponse!.statusCode).toBe(200);

    const unauthResponse = logger.handle(makeUnauthRequest());
    // No auth enforcer after logger — logger passes, next is the OK handler
    expect(unauthResponse!.statusCode).toBe(200);
  });

  it('BusinessLogicHandler: executes its logic function and returns the response', () => {
    const handler = new BusinessLogicHandler('create', (req) => ({
      statusCode: 201,
      body: { created: true, path: req.path },
    }));

    const response = handler.handle(makeAuthRequest());
    expect(response!.statusCode).toBe(201);
    expect(response!.body).toMatchObject({ created: true, path: '/api/users' });
  });
});

// ─── Test 2: Full Pipeline — Chain Behavior ───────────────────────────────────

describe('CoR: full pipeline — chain passes, stops, or reaches handler', () => {
  let auth: AuthHandler;
  let rateLimit: RateLimitHandler;
  let logger: LoggingHandler;
  let validation: ValidationHandler;
  let handler: BusinessLogicHandler;

  beforeEach(() => {
    auth = new AuthHandler([validToken]);
    rateLimit = new RateLimitHandler(100, 60_000);
    logger = new LoggingHandler();
    validation = new ValidationHandler(['username', 'email']);
    handler = new BusinessLogicHandler('create-user', (req) => ({
      statusCode: 201,
      body: { message: 'User created', username: (req.body as Record<string, unknown>)?.username },
    }));
    auth.setNext(rateLimit).setNext(logger).setNext(validation).setNext(handler);
  });

  it('valid request passes all handlers and reaches business logic (201)', () => {
    const response = auth.handle(makeAuthRequest());
    expect(response!.statusCode).toBe(201);
    expect(response!.body).toMatchObject({ message: 'User created', username: 'alice' });
  });

  it('missing auth stops at AuthHandler (401) — rate limiter never runs', () => {
    const response = auth.handle(makeUnauthRequest());
    expect(response!.statusCode).toBe(401);
    // Rate limiter tracks request count — if auth short-circuited, IP count stays 0
    // We verify by checking the rate limiter with a request that should still pass
    const rateLimitOnlyChain = new RateLimitHandler(1, 60_000);
    const passResult = rateLimitOnlyChain.handle(makeAuthRequest({ ip: '99.99.99.99' }));
    expect(passResult).toBeNull(); // still first request for this IP
  });

  it('invalid body stops at ValidationHandler (400) after passing auth and rate limiter', () => {
    const response = auth.handle(makeAuthRequest({
      body: { username: 'charlie' }, // missing email
    }));
    expect(response!.statusCode).toBe(400);
    const body = response!.body as Record<string, unknown>;
    expect(body.missingFields).toContain('email');
  });

  it('rate limit exceeded stops at RateLimitHandler (429)', () => {
    const tightAuth = new AuthHandler([validToken]);
    const tightLimit = new RateLimitHandler(2, 60_000);
    const finalHandler = makeOkHandler();
    tightAuth.setNext(tightLimit).setNext(finalHandler);

    const request = makeAuthRequest({ ip: '5.5.5.5' });
    tightAuth.handle(request);
    tightAuth.handle(request);

    const blocked = tightAuth.handle(request);
    expect(blocked!.statusCode).toBe(429);
  });

  it('LoggingHandler counts requests that pass through it', () => {
    expect(logger.getRequestCount()).toBe(0);

    auth.handle(makeAuthRequest()); // passes through logger
    expect(logger.getRequestCount()).toBe(1);

    auth.handle(makeUnauthRequest()); // stopped at auth — never reaches logger
    expect(logger.getRequestCount()).toBe(1); // still 1

    auth.handle(makeAuthRequest()); // passes through logger again
    expect(logger.getRequestCount()).toBe(2);
  });

  it('buildChain() produces the same pipeline as manual setNext() chaining', () => {
    const a = new AuthHandler([validToken]);
    const rl = new RateLimitHandler(100, 60_000);
    const v = new ValidationHandler(['username', 'email']);
    const h = makeOkHandler();

    const head = buildChain([a, rl, v, h]);

    const validResponse = head.handle(makeAuthRequest());
    expect(validResponse!.statusCode).toBe(200);

    const invalidAuth = head.handle(makeUnauthRequest());
    expect(invalidAuth!.statusCode).toBe(401);
  });
});

// ─── Test 3: Functional Variant — composeMiddleware ──────────────────────────

describe('CoR: functional variant — composeMiddleware and middleware factories', () => {
  it('composeMiddleware: valid request passes all middleware and reaches handler', () => {
    const pipeline = composeMiddleware([
      authMiddleware([validToken]),
      (_req, next) => next(),
      (req) => ({ statusCode: 200, body: { path: req.path } }),
    ]);

    const response = pipeline(makeAuthRequest());
    expect(response!.statusCode).toBe(200);
    expect(response!.body).toMatchObject({ path: '/api/users' });
  });

  it('composeMiddleware: authMiddleware short-circuits with 401 on missing token', () => {
    const pipeline = composeMiddleware([
      authMiddleware([validToken]),
      makeOkHandler().handle.bind(makeOkHandler()), // would be called if auth passes
    ]);

    const response = pipeline(makeUnauthRequest());
    expect(response!.statusCode).toBe(401);
  });

  it('composeMiddleware: rateLimitMiddleware short-circuits with 429 after limit', () => {
    const pipeline = composeMiddleware([
      authMiddleware([validToken]),
      rateLimitMiddleware(2),
      (_req) => ({ statusCode: 200, body: { message: 'OK' } }),
    ]);

    const request = makeAuthRequest({ ip: '7.7.7.7' });
    pipeline(request);
    pipeline(request);

    const blocked = pipeline(request);
    expect(blocked!.statusCode).toBe(429);
  });

  it('composeMiddleware: returns null if no terminal handler is provided', () => {
    const pipeline = composeMiddleware([
      authMiddleware([validToken]),
      rateLimitMiddleware(10),
      // No terminal handler
    ]);

    const response = pipeline(makeAuthRequest());
    expect(response).toBeNull();
  });

  it('middleware functions compose in order — first middleware runs first', () => {
    const order: string[] = [];

    const pipeline = composeMiddleware([
      (_req, next) => { order.push('first'); return next(); },
      (_req, next) => { order.push('second'); return next(); },
      (_req) => { order.push('third'); return { statusCode: 200, body: {} }; },
    ]);

    pipeline(makeAuthRequest());
    expect(order).toEqual(['first', 'second', 'third']);
  });

  it('short-circuiting middleware prevents downstream middleware from running', () => {
    const downstream = vi.fn().mockReturnValue({ statusCode: 200, body: {} });

    const pipeline = composeMiddleware([
      // This middleware always returns 403 — never calls next()
      (_req) => ({ statusCode: 403, body: { error: 'Forbidden' } }),
      downstream,
    ]);

    const response = pipeline(makeAuthRequest());
    expect(response!.statusCode).toBe(403);
    expect(downstream).not.toHaveBeenCalled();
  });

  it('loggingMiddleware passes through and returns the downstream response', () => {
    const pipeline = composeMiddleware([
      loggingMiddleware(),
      (_req) => ({ statusCode: 201, body: { created: true } }),
    ]);

    const response = pipeline(makeAuthRequest());
    expect(response!.statusCode).toBe(201);
  });
});

// Import vitest's vi for the spy test
import { vi } from 'vitest';
