# Adapter

## Design Scenario (設計情境)

> **EN**: Your app was built with Axios for HTTP requests. You need to migrate to the Fetch API, but there are hundreds of call sites that use Axios-specific syntax. How do you migrate incrementally without rewriting everything at once?
> **中文**: 你的應用程式使用 Axios 處理 HTTP 請求。你需要遷移到 Fetch API，但有數百個呼叫點使用 Axios 特定語法。你如何在不一次性重寫所有程式碼的情況下逐步遷移？

---

## [R] Requirements Exploration

### Core Problem

The application has a concrete coupling problem: hundreds of call sites depend on `axios.get(url, { params, headers, timeout })` — Axios-specific config objects, interceptor hooks, and response envelope shapes. A security audit requires migrating to the native Fetch API (lighter bundle, no external dependency, native browser support), but Fetch has a fundamentally different API surface: `fetch(url, { method, headers, signal })` returns a `Response` object that requires explicit `.json()` parsing, has different error semantics, and knows nothing about `params` serialization or `timeout`.

What varies is the underlying HTTP implementation. What must stay stable is the interface every `ApiService` call site depends on. The migration cannot happen all at once — some services use the new implementation, others still use the old one, and the product ships throughout. Without an abstraction layer, "migration" means a big-bang rewrite where everything breaks simultaneously.

The Adapter pattern solves exactly this: define a `HttpClient` interface (the **Target**) that all call sites depend on. Write an `AxiosNativeClient` that satisfies this interface directly. Write a `FetchAdapter` that wraps Fetch in the same interface. Write an `AxiosLegacyAdapter` that wraps the old AxiosLegacy library. The `ApiService` never changes. You swap adapters per-service, or globally via a DI container, and migrate incrementally — zero call-site rewrites required.

### When to Use This Pattern

- You want to use an existing class whose interface does not match the interface your code expects
- You need to create a reusable class that cooperates with unrelated or unforeseen classes — classes that don't necessarily have compatible interfaces
- You're migrating from one library/API to another and need to preserve existing call sites
- You want to wrap a third-party library so your codebase depends on your interface, not theirs (anti-corruption layer)
- Multiple incompatible versions of the same library must coexist during a transition period

### When NOT to Use It

- The interface mismatch is trivial (one method name difference) — a thin wrapper function is simpler
- You control both ends of the interface and can simply change one to match the other
- You're building new code from scratch — design the interface correctly upfront instead of adapting later
- The adaptee's interface is so semantically different that translation is lossy — consider a full rewrite or Facade instead

---

## [A] Architecture

### Classification
- **Category**: Structural
- **Scope**: Class + Object (GoF describes both variants; TypeScript favors Object Adapter)
- **Core principle**: Convert one interface to another — make incompatible interfaces work together without modifying either

### Structure

**Object Adapter (composition — preferred in TypeScript):**

```
     «interface»
     HttpClient                         AxiosNativeClient
  ──────────────────                    ──────────────────
  + get<T>(url, cfg): Promise<T>        (the Adaptee — original library)
  + post<T>(url, body, cfg): Promise<T> + get(url, config): AxiosResponse
  + put<T>(url, body, cfg): Promise<T>  + post(url, data, config): AxiosResponse
  + delete<T>(url, cfg): Promise<T>     └─ (Axios-specific interface)
         △ implements
  ┌──────┴──────┐
  │             │
FetchAdapter  AxiosLegacyAdapter
──────────    ──────────────────
- adaptee:    - adaptee: AxiosLegacy
  (fetch API)
  translates  translates
  Fetch API   AxiosLegacy API
  → HttpClient → HttpClient


ApiService
──────────────────────────────
- client: HttpClient    ← depends only on the interface
+ getUser(id): User     ← never changes regardless of adapter
```

**Class Adapter (multiple inheritance via mixin — limited in TypeScript):**

```
   HttpClient          AxiosLegacy
  (Target interface)  (Adaptee class)
         △                  △
         └──────────────────┘
           AxiosLegacyClassAdapter
           (inherits both — uses mixin pattern)
```

### Participants

| Role | Description |
|------|-------------|
| `HttpClient` | **Target** — the interface that `ApiService` and all call sites depend on. Defines `get`, `post`, `put`, `delete` with a unified config object. |
| `FetchAdapter` | **Object Adapter** — wraps the native `fetch()` API to implement `HttpClient`. Translates `HttpClientConfig` to `RequestInit`, handles `params` serialization, `timeout` via `AbortController`. |
| `AxiosLegacyAdapter` | **Object Adapter** — wraps the old `AxiosLegacy` library to implement `HttpClient`. Translates config, normalizes the response envelope, maps errors to a common shape. |
| `AxiosNativeClient` | **Adaptee** — the existing Axios-based client. Has its own interface that doesn't match `HttpClient`. This is what we're migrating away from. |
| `ApiService` | **Client** — the call site that depends only on `HttpClient`. Never changes as you swap adapters. This is the "protected" code. |

### Collaborations

The runtime sequence when `ApiService.getUser('42')` is called:

1. `ApiService` holds a `HttpClient` reference (injected via constructor).
2. `ApiService` calls `this.client.get('/users/42', { timeout: 5000 })`.
3. The **Adapter** (whichever concrete one was injected) receives the call.
4. The Adapter **translates** the `HttpClientConfig` to the adaptee's specific format:
   - `FetchAdapter`: builds `fetch(url, { signal: abortSignal, headers })`, awaits `Response`, calls `.json()`, maps to `HttpResponse`.
   - `AxiosLegacyAdapter`: calls `axiosLegacy.get(url, { timeout, headers })`, unwraps `.data`, maps to `HttpResponse`.
5. The Adapter returns an `HttpResponse<T>` — the shape `ApiService` expects.
6. `ApiService` processes the result — completely unaware of whether Fetch or Axios ran.

The key insight: `ApiService`'s code is written once and never changes. The adapter is the only place that knows about the underlying implementation.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The Target interface — what all call sites depend on
interface HttpClient {
  get<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  post<T>(url: string, body: unknown, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  put<T>(url: string, body: unknown, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  delete<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>>;
}

// Unified request config — replaces both AxiosRequestConfig and RequestInit
interface HttpClientConfig {
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
  timeout?: number;         // ms — Fetch doesn't support this natively; adapter translates
  baseURL?: string;
}

// Unified response envelope
interface HttpResponse<T> {
  data: T;
  status: number;
  headers: Record<string, string>;
}
```

### Type Relationships

- `HttpClient` is the **Target** interface — the stable contract
- `FetchAdapter` and `AxiosLegacyAdapter` **implement** `HttpClient` — they are the Adapters
- `AxiosNativeClient` is the **Adaptee** — it has its own incompatible interface
- `ApiService` **composes** a `HttpClient` — it depends on the interface, never on a concrete class
- `HttpClientConfig` and `HttpResponse<T>` are **value objects** used by the Target interface

---

## [I] Interface Definition

### Public API

```typescript
// The call site never changes — regardless of which adapter is injected
const service = new ApiService(new FetchAdapter({ baseURL: 'https://api.example.com' }));
const user = await service.getUser('42');

// Swap to AxiosLegacy adapter (e.g., in a legacy service not yet migrated)
const legacyService = new ApiService(new AxiosLegacyAdapter(axiosLegacyInstance));
const user2 = await legacyService.getUser('42'); // same call, same result shape

// During migration: the same ApiService class, different adapter
// Zero lines of ApiService code change.
```

### Extension Points

To add a new HTTP client (e.g., `got`, `ky`, `superagent`):

```typescript
class KyAdapter implements HttpClient {
  constructor(private readonly ky: KyInstance) {}

  async get<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>> {
    const response = await this.ky.get(url, { /* translate config */ }).json<T>();
    // translate ky response → HttpResponse<T>
    return { data: response, status: 200, headers: {} };
  }
  // ... post, put, delete
}

// Inject it — zero changes to ApiService
const service = new ApiService(new KyAdapter(ky.create({ prefixUrl: 'https://api.example.com' })));
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Adapter, pp. 139–150):

1. **A class adapter commits to a concrete Adaptee class.** The Class Adapter (multiple inheritance) works by subclassing the Adaptee — it can't adapt subclasses. The Object Adapter (composition) can adapt the Adaptee *and* all its subclasses.
2. **A class adapter can override Adaptee behavior.** Since the Class Adapter inherits from Adaptee, it can override methods — useful when you need to patch behavior, not just translate the interface.
3. **An object adapter lets a single Adapter work with many Adaptees.** A `FetchAdapter` can wrap any `fetch`-compatible function (native, `node-fetch`, `undici`, polyfill) — the adaptee isn't fixed at compile time.
4. **A class adapter introduces only one object.** The Object Adapter requires two objects: the Adapter and the Adaptee. For performance-critical paths this matters; for typical HTTP work it doesn't.
5. **Pluggability.** The Adapter pattern makes it easy to introduce new adaptees. Adding a new HTTP library is a matter of implementing `HttpClient` — existing code doesn't change. This is the primary benefit in the migration scenario.
6. **Two-way Adapter.** A bidirectional adapter implements both the Target *and* the Adaptee interface. Useful when both sides need to communicate with the other's interface (e.g., an SDK that must pass its own callbacks while conforming to your interface).

### TypeScript-Specific Considerations

- **Object Adapter is the natural TypeScript choice.** TypeScript doesn't support true multiple inheritance. Class Adapter requires a mixin pattern (`applyMixins`) or interface merging — both are awkward. Object Adapter (composition) is idiomatic and type-safe.
- **Generics on the Target interface.** `get<T>(url: string): Promise<HttpResponse<T>>` lets callers type their expected response. The adapter passes the generic through to the underlying implementation (Fetch's `.json<T>()`, Axios's typed response).
- **Functional variant.** A simple adapter can be expressed as a function factory: `function makeFetchClient(baseURL: string): HttpClient { return { get: ..., post: ..., ... } }`. No class boilerplate needed when there's no private state across methods.
- **Error normalization.** TypeScript's `strict` mode forces explicit error handling. The adapter is the natural place to normalize errors — converting `AxiosError` and `TypeError` from Fetch into a shared `HttpError` class that `ApiService` can handle uniformly.

### Real-World Usage in the Wild

- **`axios-fetch-adapter`** (npm): Wraps Fetch in Axios's interface so Axios-based code works in environments where XMLHttpRequest is unavailable (React Native, Cloudflare Workers). Exactly the Object Adapter pattern — Axios is the Target, Fetch is the Adaptee.
- **`node-fetch` / `undici`**: Both implement the WHATWG `fetch` interface (the Target), wrapping Node.js's `http`/`https` modules (the Adaptee). Node didn't have native `fetch` until v18. These libraries are object adapters that brought browser-API code to Node.
- **Passport.js strategies**: Each authentication strategy adapts a third-party OAuth provider (GitHub, Google, Twitter) to Passport's `verify` callback interface. The Strategy pattern handles the "algorithm varies" concern; internally each strategy is an Adapter that converts the provider's OAuth response to Passport's normalized `profile` object.
- **TypeORM / Prisma drivers**: Database drivers (`pg`, `mysql2`, `sqlite3`) have wildly different query APIs. TypeORM wraps each in a `QueryRunner` adapter that speaks a uniform internal interface. Your entities and repositories depend on the QueryRunner interface — never on `pg` directly.
- **React Testing Library's `act()`**: Adapts React's internal scheduler to Jest's synchronous test runner. Jest expects synchronous assertions; React's rendering is asynchronous. `act()` is a Class Adapter pattern — it wraps React's async internals in a synchronous-compatible interface.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Facade | Similar structure, different intent | Facade defines a *new, simplified* interface over a complex subsystem — it reduces complexity. Adapter *converts* an existing interface to match another existing interface — it solves incompatibility. Facade rarely has a pre-existing Target interface; Adapter always does. |
| Decorator | Similar structure, different intent | Both wrap an object and forward calls. Decorator *adds behavior* (logging, caching, retry) while preserving the same interface. Adapter *converts* the interface without adding behavior. If the wrapper changes the interface, it's an Adapter. If it keeps the same interface and adds capabilities, it's a Decorator. |
| Proxy | Similar structure, different purpose | Proxy keeps the same interface as the subject and controls access (lazy init, remote, protection). Adapter changes the interface to make incompatible things compatible. A Proxy could be layered on top of an Adapter, but they serve different purposes. |
| Bridge | Complement | Bridge separates an abstraction hierarchy from its implementation hierarchy so both can vary independently. Adapter makes existing things work together after the fact. Bridge is designed up-front; Adapter is applied retroactively. |

### Key Design Insights

1. **The Target interface is the migration contract.** In a real codebase migration, the Adapter pattern's value is entirely in defining `HttpClient` first, before touching any call site. Every service binds to this interface. The adapter is disposable — once Fetch is proven, `AxiosLegacyAdapter` can be deleted. The call sites never noticed.
2. **Prefer Object Adapter for flexibility.** Class Adapter (inheritance) is brittle: it commits to one Adaptee class at compile time and can't wrap subclasses or mocks. Object Adapter (composition) works with any object that satisfies the Adaptee's protocol — including mock objects in tests. This distinction is why Adapter benefits enormously from TypeScript's structural typing.
3. **Common mistake — confusing Adapter with Facade.** Both wrap something. The test: does the wrapping class have a pre-existing Target interface it's conforming to? If yes, it's an Adapter (incompatibility problem). If you're inventing a new simplified API from scratch, it's a Facade (complexity problem). In practice, ask: "Am I converting interface A to interface B, or am I hiding the complexity of system X?"
