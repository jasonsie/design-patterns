# Chain of Responsibility

## Design Scenario (設計情境)

> **EN**: You're building an Express-like middleware system. A request goes through auth, rate limiting, logging, validation, and the actual handler in sequence. Each step can abort the chain early. How do you compose these steps without coupling them to each other?
> **中文**: 你正在構建一個類似 Express 的中間件系統。請求依序通過認證、頻率限制、日誌、驗證和實際處理器。每個步驟都可以提早中止鏈。你如何在不耦合各步驟的情況下組合這些步驟？

---

## [R] Requirements Exploration

### Core Problem

A web server needs to run every inbound request through a series of gatekeepers: authenticate the caller, enforce rate limits, log the activity, validate the payload, then execute the actual business logic. The naive implementation puts all of this in a single large function, or worse, nests conditionals inside the route handler. Adding a new step (CORS, CSRF, tracing) requires modifying existing handler code. Removing a step (e.g., disabling rate limiting in dev) requires more changes.

Chain of Responsibility solves this by making each step an independent object that knows only about the next step in the chain. Each handler has a single responsibility: check its condition, short-circuit with an error if it fails, or pass the request forward. The chain can be assembled and reconfigured without touching any individual handler. Adding a new step is adding a new class and inserting it into the chain — nothing else changes.

### When to Use This Pattern

- You have a sequence of processing steps where each step may either handle or pass the request
- You want to decouple senders and receivers: the sender doesn't know which specific handler will process its request
- You need to be able to reconfigure the chain at runtime (different chains for different routes, environments, or tenants)
- Processing steps need to be added, reordered, or removed without touching adjacent handlers
- Multiple handlers might handle the same request (CoR allows all to see it, not just the first match)

### When NOT to Use It

- The handling order is fixed and never changes — a simple sequential function call is clearer
- Every request must be handled — if falling off the end of the chain is a bug, use a Template Method instead
- Debugging is critical — CoR chains can be hard to trace when requests pass through many handlers
- You need centralized dispatch logic — use Mediator instead (Mediator knows all participants; CoR handlers know only their neighbor)

---

## [A] Architecture

### Classification

- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Decouple request senders from receivers — each handler in a linear chain decides independently whether to handle or forward, without any handler knowing the full chain

### Structure

```
Client
  │
  ▼
┌──────────────────────────┐
│   <<interface>> Handler  │
│──────────────────────────│
│ + setNext(h): Handler    │
│ + handle(req): Res|null  │
└──────────────────────────┘
         △ extends
         │
┌──────────────────────────┐
│    AbstractHandler       │
│──────────────────────────│
│ - next: Handler | null   │
│──────────────────────────│
│ + setNext(h): Handler    │──► sets next, returns next (fluent)
│ + handle(req): Res|null  │──► delegates to this.next?.handle(req)
└──────────────────────────┘
         △ extends
         ├──────────────────────┬──────────────────────┬────────────────────────┐
         │                      │                      │                        │
┌────────────────┐   ┌──────────────────┐   ┌──────────────────┐   ┌────────────────────┐
│  AuthHandler   │   │ RateLimitHandler │   │  LoggingHandler  │   │ ValidationHandler  │
│────────────────│   │──────────────────│   │──────────────────│   │────────────────────│
│ checks token   │   │ checks req/min   │   │ logs + passes    │   │ checks body schema │
│ ─── 401 ───►  │   │ ─── 429 ───►    │   │ never blocks     │   │ ─── 400 ───►       │
│ or super()     │   │ or super()       │   │ always super()   │   │ or super()         │
└────────────────┘   └──────────────────┘   └──────────────────┘   └────────────────────┘
                                                                              │
                                                                              ▼
                                                                  ┌──────────────────────┐
                                                                  │ BusinessLogicHandler │
                                                                  │──────────────────────│
                                                                  │ runs business logic  │
                                                                  │ always returns a Res │
                                                                  └──────────────────────┘

Chain assembly (fluent):
  auth.setNext(rateLimit).setNext(logger).setNext(validation).setNext(handler)
```

### Participants

| Role | Class | Description |
|------|-------|-------------|
| Handler | `Handler` (interface) | Defines `setNext()` and `handle()`. Every link in the chain satisfies this contract. |
| AbstractHandler | `AbstractHandler` | Implements `setNext()` and a default `handle()` that delegates to `next`. ConcreteHandlers call `super.handle()` to pass forward. |
| ConcreteHandler (gate) | `AuthHandler`, `RateLimitHandler`, `ValidationHandler` | Check a condition. Return an error response to short-circuit, or call `super.handle()` to pass forward. |
| ConcreteHandler (pass-through) | `LoggingHandler` | Never short-circuits. Performs a side effect (logging), then always calls `super.handle()`. |
| ConcreteHandler (terminal) | `BusinessLogicHandler` | Final handler. Does not call `super.handle()`. Always returns a non-null response. |

### Collaborations

1. Client builds the chain: `auth.setNext(rateLimit).setNext(logger).setNext(validation).setNext(handler)`.
2. Client dispatches: `auth.handle(request)`.
3. `AuthHandler.handle()` checks the Authorization header. On failure: returns 401 immediately (chain stops). On success: calls `super.handle(request)` → delegates to `RateLimitHandler`.
4. This continues until either a handler short-circuits (returns an error response) or the terminal `BusinessLogicHandler` produces the final response.
5. The response bubbles back up through the call stack to the client — `LoggingHandler` can observe both the inbound request and the outbound response by capturing the return value of `super.handle()`.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface HttpRequest {
  readonly method: HttpMethod;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: Readonly<Record<string, unknown>>;
  readonly ip: string;  // used by rate limiter
}

interface HttpResponse {
  readonly statusCode: number;
  readonly body: Readonly<Record<string, unknown>>;
}

interface Handler {
  setNext(handler: Handler): Handler;    // returns next — enables fluent chaining
  handle(request: HttpRequest): HttpResponse | null; // null = chain exhausted, no handler
}

// Functional variant
type Middleware = (
  request: HttpRequest,
  next: () => HttpResponse | null,
) => HttpResponse | null;
```

### Type Relationships

- `Handler` is the stable interface — the client depends only on this
- `AbstractHandler` provides the default chain-linking implementation — ConcreteHandlers extend it
- `HttpRequest` and `HttpResponse` are value objects — immutable data carriers
- `Middleware` (functional) is a function type — closures replace class instances
- `buildChain(handlers[])` is a factory function that links an array into a chain

---

## [I] Interface Definition

### Public API

```typescript
// Build a chain manually (fluent)
const auth = new AuthHandler(['my-secret-token']);
const rateLimit = new RateLimitHandler(100, 60_000); // 100 req/min
const logger = new LoggingHandler();
const validation = new ValidationHandler(['username', 'email']);
const handler = new BusinessLogicHandler('create-user', (req) => ({
  statusCode: 201,
  body: { created: req.body },
}));

auth.setNext(rateLimit).setNext(logger).setNext(validation).setNext(handler);

// Dispatch — client only knows about the head of the chain
const response = auth.handle({
  method: 'POST',
  path: '/api/users',
  headers: { authorization: 'Bearer my-secret-token' },
  body: { username: 'alice', email: 'alice@example.com' },
  ip: '10.0.0.1',
});

// Build a chain from an array (utility function)
const head = buildChain([auth, rateLimit, logger, validation, handler]);

// Functional variant — composeMiddleware
const pipeline = composeMiddleware([
  loggingMiddleware(),
  authMiddleware(['my-token']),
  rateLimitMiddleware(100),
  (req) => ({ statusCode: 200, body: { path: req.path } }),
]);
const fnResponse = pipeline(request);
```

### Extension Points

To add a new handler (e.g., CORS, CSRF, tracing):

```typescript
class CorsHandler extends AbstractHandler {
  handle(request: HttpRequest): HttpResponse | null {
    if (!request.headers['origin']) {
      return { statusCode: 403, body: { error: 'CORS: origin required' } };
    }
    return super.handle(request); // pass to next
  }
}

// Insert at position — no other handlers change
auth.setNext(cors).setNext(rateLimit).setNext(logger)...
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Chain of Responsibility, pp. 225–232):

1. **Reduced coupling.** The handler and the client are decoupled. The client only holds a reference to the chain head (the `Handler` interface). It doesn't know which concrete handler will process the request, or how many handlers exist in the chain.
2. **Added flexibility in assigning responsibilities to objects.** Chain of Responsibility provides flexibility in distributing responsibilities. You can add or change a handler's responsibilities at runtime by reconfiguring the chain — insert, remove, or reorder without touching other handlers.
3. **Receipt is not guaranteed.** A request can fall off the end of the chain if no handler processes it (returns null). This can be a feature (optional handling) or a bug (missing terminal handler). Guard against it by always including a terminal handler, or by checking the return value.
4. **Can be hard to debug.** When a request passes through many handlers, tracing which one handled (or dropped) it requires logging in each handler. The `LoggingHandler` addresses this at the middleware level.
5. **Performance impact of long chains.** Each handler adds a call-stack frame. For extremely hot paths with 50+ handlers, the overhead is measurable. Mitigate by combining fine-grained handlers into coarser composites.

### TypeScript-Specific Considerations

- **`setNext()` returns `Handler` for fluent chaining**: Without this, you'd write `auth.setNext(rateLimit); rateLimit.setNext(logger);` — verbose. Returning the next handler enables `auth.setNext(rateLimit).setNext(logger)...` — reads like prose.
- **`handle()` returns `HttpResponse | null`**: `null` signals chain exhaustion (no handler fired). This is cleaner than throwing — the caller can inspect the return value without try/catch.
- **`super.handle()` is the pass-through**: ConcreteHandlers that want to continue the chain call `super.handle(request)`. This is the convention that makes `AbstractHandler` work. Forgetting `super.handle()` silently terminates the chain — document this clearly.
- **Functional variant is often more ergonomic**: For the middleware domain specifically, Koa-style `async (ctx, next) => { ... await next(); ... }` is more natural than class hierarchies. The functional `composeMiddleware` variant is idiomatic for TypeScript web frameworks.
- **Immutable requests**: `HttpRequest` uses `readonly` throughout. Handlers should never mutate the request — if they need to annotate it (e.g., add a `userId` from auth), use `Object.assign({}, request, { userId })` to produce a new value rather than mutating.

### Real-World Usage in the Wild

- **Express.js middleware**: `app.use(cors())`, `app.use(rateLimit())`, `app.use(authenticate())`, `app.use(router)` is a textbook CoR chain. Each middleware is a `(req, res, next) => void` function. Calling `next()` passes the request forward. Not calling `next()` short-circuits. The order of `app.use()` calls defines the chain.
- **Koa.js "onion" middleware**: Koa's `compose()` (from `koa-compose`) implements CoR with bidirectional flow — middleware runs before *and* after the downstream chain via `await next()`. The request flows in, the response flows back out through each middleware layer.
- **Java Servlet Filters (`javax.servlet.Filter`)**: `FilterChain` is the GoF Caretaker of the CoR chain. Each `Filter` calls `chain.doFilter(request, response)` to pass control forward. Spring Security's filter chain (30+ filters) is a large-scale production CoR implementation.
- **AWS Lambda Powertools Middleware**: The `@middy/core` library wraps Lambda handlers with a middleware chain. Each middleware can run code before and after the handler — identical to Koa's model. CoR is the foundation of all Lambda middleware libraries.
- **TypeScript/Node `http` interceptors (Axios interceptors)**: `axios.interceptors.request.use()` and `axios.interceptors.response.use()` build a CoR chain around HTTP requests. Request interceptors run before the call; response interceptors run after. Each interceptor can transform or reject the request/response.

### CoR vs. Mediator — Key Distinction

Both patterns decouple objects that need to communicate. The difference is topology:

| | Chain of Responsibility | Mediator |
|---|---|---|
| **Topology** | Linear (each handler knows only the next) | Centralized (mediator knows all participants) |
| **Who knows whom** | Handler A knows Handler B; B knows C | Mediator knows A, B, C; A/B/C know only the mediator |
| **Request flow** | Sequential — request passes along the chain | Hub-and-spoke — request goes to mediator, mediator dispatches |
| **Adding a handler** | Insert into chain — neighbors may need updating | Register with mediator — existing handlers don't change |
| **Debugging** | Trace through chain step by step | Inspect mediator's dispatch table |
| **Best for** | Ordered, gated pipelines (auth → rate limit → business logic) | Complex N:M communication (chat room, event bus, air traffic control) |

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Mediator | Contrast | Mediator centralizes all interactions in one object. CoR distributes responsibility linearly. Use CoR when processing is sequential and ordered; use Mediator when dispatch logic is complex and centralized. |
| Command | Complement | Command encapsulates a request as an object. CoR determines which handler processes it. Combine them: wrap a Command in a CoR chain where each handler checks if it handles this command type. |
| Composite | Complement | A Composite tree is a form of CoR — `Component.handle()` delegates to children. The Composite pattern naturally forms a CoR-like delegation hierarchy for tree-structured processing. |
| Decorator | Contrast | Decorator adds behavior to an object by wrapping it. CoR passes a request along a chain of independent handlers. Decorator *enhances* the same interface; CoR *routes* to different handlers. |
| Strategy | Contrast | Strategy replaces the entire algorithm. CoR passes a request along a chain where any handler may respond. Strategy selects one algorithm; CoR selects zero or more handlers. |
