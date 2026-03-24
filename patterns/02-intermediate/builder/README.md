# Builder

## Design Scenario (設計情境)

> **EN**: Your REST API client must construct `HttpRequest` objects that can have headers, query params, a body, authentication, and a timeout — all optional except the URL. How do you avoid a 7-parameter constructor where callers pass `undefined` for every field they don't need, and how do you encode common configurations (authenticated GET, public GET, authenticated POST) so they don't have to be repeated at every call site?
> **中文**: 你的 REST API 客戶端需要建構可帶有 headers、查詢參數、body、認證和超時的 `HttpRequest` 物件，除 URL 外其餘皆為選填。如何避免每個呼叫端都傳入大量 `undefined` 的七參數建構式，並且將常用組合（已驗證的 GET、公開 GET、已驗證的 POST）封裝起來，避免到處重複？

---

## [R] Requirements Exploration

### Core Problem

A naive implementation represents a request as a constructor call:

```typescript
// Telescoping constructor — which argument is which?
const req = new HttpRequest(
  'https://api.example.com/orders', // url
  'POST',                           // method
  { 'Accept': 'application/json' }, // headers
  undefined,                        // params — not needed here, but must be passed
  { item: 'Widget', qty: 1 },       // body
  { type: 'bearer', token: TOKEN }, // auth
  15_000,                           // timeoutMs
);
```

The problem compounds as features grow. Adding a `retryPolicy` parameter breaks every existing call. Callers have no named, self-documenting steps — they must remember the positional order. A related class that needs four of the seven fields still has to pass three `undefined` values. Tests become cluttered with noise.

The Builder pattern solves this by replacing the monolithic constructor with a **step-by-step construction protocol**. Each step is a named method — `withUrl()`, `withBody()`, `withAuth()` — and only relevant steps need to be called. The terminal `build()` method assembles and validates the immutable Product. The Director (here: `ApiClient`) encodes the most common multi-step sequences so callers never repeat them.

### When to Use This Pattern
- An object has many optional configuration fields and a monolithic constructor becomes unreadable
- The same construction process should be reusable across different configurations (e.g., authenticated vs. public requests)
- You want to enforce validation at construction time (`build()` can throw, `new` cannot easily)
- You need to produce immutable Products — the Builder accumulates mutable state, `build()` freezes it
- The object has a complex assembly order (e.g., `withBody()` should auto-set `Content-Type` before the Product is built)

### When NOT to Use It
- The object has two or three parameters — use a plain options object `{ url, method, headers }` instead
- All fields are required — a regular constructor with named parameters is cleaner
- The construction process does not vary and there is only one kind of Product — an object literal is simpler
- Performance is critical and the allocation of a builder object per request is measurable overhead

---

## [A] Architecture

### Classification
- **Category**: Creational
- **Scope**: Object
- **Core principle**: Separate construction from representation — the same builder protocol assembles different Products depending on which steps are invoked and in what order

### Structure

```
┌────────────────────────────────────┐
│            ApiClient               │
│  (Director)                        │
│────────────────────────────────────│
│ + buildAuthenticatedRequest()      │
│ + buildPublicRequest()             │
│ + buildPostRequest()               │
└──────────────┬─────────────────────┘
               │ creates and directs
               ▼
   ┌───────────────────────────┐
   │  <<interface>>            │
   │  RequestBuilder           │
   │───────────────────────────│
   │ + withUrl(url): this      │
   │ + withMethod(m): this     │
   │ + withHeaders(h): this    │
   │ + withParams(p): this     │
   │ + withBody(b): this       │
   │ + withAuth(a): this       │
   │ + withTimeout(t): this    │
   │ + build(): HttpRequest    │
   └───────────────┬───────────┘
                   △ implements
                   │
   ┌───────────────────────────┐
   │   HttpRequestBuilder      │
   │  (ConcreteBuilder)        │
   │───────────────────────────│
   │ - _url: string            │
   │ - _method: HttpMethod     │
   │ - _headers: Record<k,v>   │
   │ - _params: Record<k,v>    │
   │ - _body: unknown          │
   │ - _auth: AuthConfig?      │
   │ - _timeoutMs: number      │
   │───────────────────────────│
   │ + withUrl(): this         │
   │ + withMethod(): this      │
   │ + withHeaders(): this     │
   │ + withParams(): this      │
   │ + withBody(): this        │
   │ + withAuth(): this        │
   │ + withTimeout(): this     │
   │ + build(): HttpRequest    │ ──────▶ ┌──────────────────┐
   └───────────────────────────┘         │   HttpRequest    │
                                         │  (Product)       │
                                         │──────────────────│
                                         │ readonly url      │
                                         │ readonly method   │
                                         │ readonly headers  │
                                         │ readonly params   │
                                         │ readonly body     │
                                         │ readonly auth     │
                                         │ readonly timeout  │
                                         └──────────────────┘
```

### Participants
| Role | Class | Description |
|------|-------|-------------|
| Builder | `RequestBuilder` | Declares the step-by-step construction protocol as an interface. Each method returns `this` for fluent chaining. |
| ConcreteBuilder | `HttpRequestBuilder` | Implements `RequestBuilder` by accumulating mutable state in private fields. `build()` assembles the immutable Product. |
| Director | `ApiClient` | Encodes reusable multi-step build sequences (`buildAuthenticatedRequest`, `buildPublicRequest`, `buildPostRequest`). Optional — clients can use the builder directly. |
| Product | `HttpRequest` | The complex object being constructed. Immutable (frozen) — all fields are `readonly`. Produced only by `build()`. |

### Collaborations

1. The client (or Director) creates an `HttpRequestBuilder` instance.
2. The client calls step methods — each returns `this` to allow chaining.
3. The client calls `build()` — the builder validates required fields, assembles the `HttpRequest`, and freezes all nested objects.
4. The client uses the immutable `HttpRequest`. The builder is discarded.

The Director shortens this: the client calls `client.buildAuthenticatedRequest('/orders')` and receives the fully-assembled Product without touching the builder at all. Internally the Director runs steps 1–3.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type AuthConfig =
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'api-key'; header: string; key: string };

// The Product — produced exclusively by build()
interface HttpRequest {
  readonly url: string;
  readonly method: HttpMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly params: Readonly<Record<string, string>>;
  readonly body: unknown | undefined;
  readonly auth: AuthConfig | undefined;
  readonly timeoutMs: number;
}

// The Builder interface — the construction protocol
interface RequestBuilder {
  withUrl(url: string): this;
  withMethod(method: HttpMethod): this;
  withHeaders(headers: Record<string, string>): this;
  withParams(params: Record<string, string>): this;
  withBody(body: unknown): this;
  withAuth(auth: AuthConfig): this;
  withTimeout(timeoutMs: number): this;
  build(): HttpRequest;
}
```

### Type Relationships

- `HttpRequest` is the **Product** — immutable value object, no behavior
- `RequestBuilder` is the **interface** — declares the step protocol
- `HttpRequestBuilder` **implements** `RequestBuilder` with mutable private state
- `ApiClient` **composes** `HttpRequestBuilder` — the Director creates and configures builders internally

---

## [I] Interface Definition

### Public API

```typescript
// Option 1: Direct builder usage
const req = new HttpRequestBuilder()
  .withUrl('https://api.example.com/orders')
  .withMethod('POST')
  .withAuth({ type: 'bearer', token: 'tok-xyz' })
  .withBody({ item: 'Widget', qty: 2 })
  .withTimeout(15_000)
  .build();

// Option 2: Director — predefined configurations
const client = new ApiClient('https://api.example.com', 'tok-xyz');
const authGet  = client.buildAuthenticatedRequest('/orders');
const pubGet   = client.buildPublicRequest('/status');
const authPost = client.buildPostRequest('/orders', { item: 'Widget', qty: 2 });

// Option 3: Functional builder — immutable, safe to branch
const base = createRequest()
  .withUrl('https://api.example.com/search')
  .withHeaders({ Accept: 'application/json' })
  .withParams({ q: 'typescript' });

const page1 = base.withParams({ page: '1' }).build(); // base unchanged
const page2 = base.withParams({ page: '2' }).build(); // independent Product
```

### Extension Points

To add a new concrete builder (e.g., one that signs requests with HMAC):

```typescript
class SignedRequestBuilder implements RequestBuilder {
  private inner = new HttpRequestBuilder();
  private signingKey = '';

  withSigningKey(key: string): this { this.signingKey = key; return this; }

  withUrl(url: string): this { this.inner.withUrl(url); return this; }
  // ... delegate all other steps to this.inner ...

  build(): HttpRequest {
    const req = this.inner.build();
    const signature = hmacSign(req, this.signingKey);
    // Return a new frozen object with the added X-Signature header
    return Object.freeze({ ...req, headers: { ...req.headers, 'X-Signature': signature } });
  }
}

// Usage — same step API, different Product
const signed = new SignedRequestBuilder()
  .withUrl('https://secure.example.com/transfer')
  .withMethod('POST')
  .withSigningKey('sk-hmac-secret')
  .build();
```

The Director and all callers remain unchanged — they depend on the `RequestBuilder` interface.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Builder, pp. 110–116):

1. **Lets you vary a Product's internal representation.** The Director uses the same `RequestBuilder` interface but could direct different ConcreteBuilders (e.g., `HttpRequestBuilder` vs. `GraphQLRequestBuilder`) to produce structurally different Products from the same sequence of named steps.
2. **Isolates code for construction and representation.** The Director only knows the abstract `RequestBuilder`. Callers only know the immutable `HttpRequest`. Neither knows about the builder's internal mutable state. This separation makes each independently testable.
3. **Finer control over the construction process.** Unlike creational patterns that produce the Product in a single call, the Builder constructs step by step. This allows the Director to interleave conditional logic between steps — something impossible with a single constructor.
4. **The Product must be assembled before it's usable.** The builder accumulates partial state that is invalid mid-construction. If the Product escapes before `build()`, it may be inconsistent. Mitigation: make the Product's constructor package-private and only accessible from the builder.

### TypeScript-Specific Considerations

- **`return this` with `this` return type**: TypeScript's `this` return type enables safe subtype chaining. A subclass of `HttpRequestBuilder` can add methods (`withSigningKey()`) and chain them with inherited methods — the chain returns the subclass type, not the parent type. This is a key advantage over returning the concrete class directly.
- **Immutable functional variant**: The `createRequest()` functional builder demonstrates *persistent* (immutable) data structures — each step returns a new builder holding a new config record. This allows pre-built base configurations to be safely reused and branched without cloning or resetting.
- **Options object vs. Builder**: For objects with 4+ optional fields, a plain options object `{ url, method, headers?, params?, body?, auth?, timeoutMs? }` is a valid simpler alternative. The Builder adds value when: (a) some steps have side effects (auto-set headers on `withBody()`), (b) the Director needs to call steps conditionally, or (c) the Product must be validated before assembly.
- **Validation at `build()` time**: Constructors cannot throw in TypeScript without making the type unsound (the variable is typed as `T` but holds `undefined`). `build()` is a factory method — it can throw synchronously and the caller handles it. This is the idiomatic way to validate at construction time.

### Real-World Usage in the Wild

- **`axios` request config builders**: While Axios uses a plain config object, many wrapper libraries build on top with a builder-style API — each method returns the builder instance and `send()` or `execute()` acts as `build()`. The pattern is ubiquitous in HTTP client wrappers.
- **`@aws-sdk/client-s3` — `PutObjectCommand`**: AWS SDK v3 commands are constructed via a config object (a degenerate builder), but the SDK also exposes `RequestPresigner.presign(command, options)` where `options` is assembled via builder-style option chains. The `S3RequestPresignerOptions` builder lets callers set `expiresIn`, `unhoistableHeaders`, and `signingDate` independently.
- **Kotlin's `OkHttp` `Request.Builder`**: The canonical real-world Builder example in JVM ecosystems. `Request.Builder().url(url).method("POST", body).header("Accept", "application/json").build()` is used in millions of Android apps. The pattern is so natural for HTTP requests that it became the standard library API.
- **SQL query builders (`kysely`, `knex`, `drizzle`)**: Every SQL query builder implements the Builder pattern. `db.selectFrom('users').where('id', '=', 1).select(['name', 'email']).limit(10).execute()` builds a `CompiledQuery` (the Product) through a sequence of named steps. The Director equivalent is a repository layer that encodes common query patterns.
- **Jest's `expect` chain**: `expect(val).not.toEqual(other)` is a degenerate Builder — `expect()` returns a builder, `.not` modifies state, `.toEqual()` is the terminal method that assembles and evaluates the assertion.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Abstract Factory | Complement | Abstract Factory creates *families* of related objects. Builder constructs a single *complex* object step by step. Use Abstract Factory to select which ConcreteBuilder to use; use Builder to construct the Product. |
| Factory Method | Related | Factory Method creates objects in a single call; Builder accumulates state across multiple calls. Factory Method is for Products whose construction is straightforward; Builder is for Products with many optional, composable parts. |
| Prototype | Alternative | Prototype clones an existing object to produce new instances with slight variations. If the Product can be cloned and then mutated, Prototype may be simpler. Builder is better when construction order matters or when intermediate states are invalid. |
| Composite | Complement | Builder is often used to construct Composite trees. Each `with*()` step adds a node; `build()` assembles the final tree. AST builders, DOM builders, and query builders all combine Builder with Composite. |
| Fluent Interface | Implementation | The `return this` method chaining technique is the implementation mechanism for the Builder's step API. Fluent Interface is the "how"; Builder is the "what". Not all fluent interfaces are Builders (e.g., `Array.filter().map()` is not a Builder). |

### Key Design Insights

1. **`build()` is not optional.** The pattern's invariant is that the Product is only produced at `build()` time. If steps could partially produce a valid Product, callers would skip `build()` and the validation guarantee is lost. Enforce this by making `HttpRequest`'s constructor private (or by not exposing it at all — as an interface, it has no constructor).
2. **Directors are optional but valuable.** The GoF book says "the Director is not required" — clients can drive the builder directly. Add a Director when you find yourself repeating the same 5-step chain in 3+ places. The Director is the "application-layer" extraction of a common build sequence.
3. **Mutable builder, immutable Product.** The ConcreteBuilder's internal fields are mutable by design — that is how steps accumulate state. The Product must be immutable — freeze all nested objects in `build()`. This distinction is the pattern's core discipline.
4. **Common mistake — using the builder as a DTO.** A builder that is passed to functions (instead of the Product it builds) breaks the separation. Once `build()` is called, discard the builder. If you need to clone or modify a Product, create a new builder and start again — or add a static `from(req: HttpRequest): HttpRequestBuilder` factory.
