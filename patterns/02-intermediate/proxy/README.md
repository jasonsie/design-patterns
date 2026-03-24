# Proxy

## Design Scenario (設計情境)

> **EN**: Your ORM loads related entities eagerly by default — when you fetch 100 users, it automatically fires 100 additional `SELECT * FROM posts WHERE user_id = ?` queries, one per user, even when your page only shows user names. How do you design an object that looks and behaves exactly like a real User — but defers the database query until data is actually accessed?
> **中文**: 你的 ORM 預設以 eager loading 載入關聯實體 — 當你取得 100 位使用者時，系統自動對每位使用者執行一次 `SELECT * FROM posts WHERE user_id = ?`，即使頁面只顯示使用者名稱。你如何設計一個在外觀和行為上與真實 User 完全相同的物件，但將資料庫查詢延遲至資料真正被存取時才執行？

---

## [R] Requirements Exploration

### Core Problem

The N+1 query problem is the canonical eager-loading pitfall in ORM frameworks. Fetching a list of users is one query. But if the ORM automatically populates `user.posts` at load time, you fire an additional query for every user — 100 users become 101 queries. Most pages only use a small subset of the loaded relations; the rest are pure waste.

The naive fix is to make `posts` optional (`posts?: Post[]`) and check `if (user.posts)` everywhere. But now clients must manually check for missing data, and the loading logic bleeds into every call site. More subtly: making `posts` optional changes the `User` type, which breaks every downstream function expecting a fully-hydrated User.

The Proxy pattern solves this without touching the `User` interface. A `LazyUserProxy` implements the same `User` interface as `RealUser`. Client code uses the proxy exactly like it uses the real object — same property accesses, same method calls. Internally, the proxy tracks whether data has been loaded and fires the query on the first `getPosts()` call. From the client's perspective, the type is `User` throughout — no optionality, no manual checks, no loading logic scattered across the application.

### When to Use This Pattern
- **Virtual Proxy**: the real object is expensive to create or load, and you want to defer cost until actually needed (lazy loading, lazy initialization)
- **Caching Proxy**: the real object's operations are expensive and the results can be reused (memoization of database calls, API responses)
- **Remote Proxy**: the real object lives on a different machine; the proxy handles serialization, network calls, and deserialization — making remote access look local
- **Protection Proxy**: different callers should have different access rights; the proxy enforces authorization without modifying the real object
- **Logging Proxy**: you want to add auditing or timing to an object's methods without modifying the object or its interface

### When NOT to Use It
- The cost of indirection (an extra object and method call) matters more than the benefit (negligible for I/O-bound operations, relevant for CPU-bound tight loops)
- The Subject interface is very large — the proxy must re-implement every method, which is verbose. Consider the JS `Proxy` API for large interfaces
- The real object is cheap to create and you don't need caching, logging, or access control — a proxy adds complexity without benefit
- You control both the client and the subject and can simply add lazy loading or caching directly to the subject without a separate proxy layer

---

## [A] Architecture

### Classification
- **Category**: Structural
- **Scope**: Object
- **Core principle**: Control access — the proxy controls *when*, *how*, and *whether* the client's requests reach the real subject, without the client knowing a proxy exists

### Structure

```
┌────────────────────┐
│     Client         │
│                    │
│  user.getPosts()   │
└────────┬───────────┘
         │ uses (via interface)
         ▼
┌──────────────────────────────┐
│      <<interface>>           │
│          User                │
│──────────────────────────────│
│ + id: string (readonly)      │
│ + name: string (readonly)    │
│ + email: string (readonly)   │
│ + getPosts(): Promise<Post[]>│
│ + getSummary(): string       │
└──────────┬───────────────────┘
           △ implements
  ┌────────┴─────────────────────────────────┐
  │                │                         │
  ▼                ▼                         ▼
┌──────────┐  ┌───────────────┐  ┌─────────────────────┐
│ RealUser │  │ LazyUserProxy │  │  CachingUserProxy   │
│(RealSubj)│  │(Virtual Proxy)│  │  (Caching Proxy)    │
│──────────│  │───────────────│  │─────────────────────│
│ id       │  │ id            │  │ subject: User        │
│ name     │  │ name          │  │ _cachedPosts: Post[] │
│ email    │  │ email         │  │─────────────────────│
│ repo     │  │ _posts?       │  │ getPosts(): hit/miss │
│──────────│  │ _loading?     │  │ invalidateCache()    │
│getPosts()│  │ repo          │  └─────────────────────┘
│  (hits   │  │───────────────│
│   DB)    │  │ getPosts():   │  ┌─────────────────────┐
└──────────┘  │  deferred     │  │  LoggingUserProxy   │
              └───────────────┘  │  (Logging Proxy)    │
                                 │─────────────────────│
                                 │ subject: User        │
                                 │ log: string[]        │
                                 │─────────────────────│
                                 │ getPosts(): log+fwd  │
                                 │ getSummary():log+fwd │
                                 │ getAuditLog()        │
                                 └─────────────────────┘
```

### Participants
| Role | Class | Description |
|------|-------|-------------|
| Subject | `User` | Interface shared by RealSubject and all Proxies. Clients depend only on this — they never see `RealUser` or a proxy class name. |
| RealSubject | `RealUser` | Performs actual database operations. Created directly only when lazy-loading is not needed. |
| Virtual Proxy | `LazyUserProxy` | Defers `getPosts()` until first access. Caches the result internally. Concurrent first-calls share the same promise. |
| Caching Proxy | `CachingUserProxy` | Wraps any `User`, caches `getPosts()` results. Supports `invalidateCache()`. Can wrap `LazyUserProxy` (proxy composition). |
| Logging Proxy | `LoggingUserProxy` | Wraps any `User`, records every method call with timing in an audit log. Transparent to results. |
| Repository | `UserRepository` | Abstracts the data store. Proxies depend on this, not on any concrete database class. Tests substitute it with an in-memory implementation. |

### Collaborations

1. The application creates either a `RealUser` or a proxy (`LazyUserProxy`) and stores it behind the `User` interface.
2. Client code calls `user.getPosts()` — it cannot tell whether the receiver is real or proxy.
3. The proxy intercepts the call. Depending on its type:
   - `LazyUserProxy`: if not yet loaded, fires the repository query and caches the result; subsequent calls return the cache.
   - `CachingUserProxy`: if cache is warm, returns immediately; if cold, forwards to its wrapped subject.
   - `LoggingUserProxy`: records the call, forwards to its subject, records the result.
4. The `RealUser` (if reached) executes the actual query via `UserRepository`.
5. Proxies can be composed in a chain: `LoggingProxy → CachingProxy → LazyProxy → RealUser`. Each layer knows only the next one via the `User` interface.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
interface Post {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly publishedAt: Date;
}

// The Subject interface — shared by RealUser and all proxies
interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  getPosts(): Promise<Post[]>;
  getSummary(): string;
}

// Repository abstraction — proxies depend on this, not on a concrete DB driver
interface UserRepository {
  findById(id: string): Promise<RealUser | undefined>;
  findPostsByUserId(userId: string): Promise<Post[]>;
}
```

### Type Relationships

- `User` is the **Subject interface** — the stable contract clients depend on
- `RealUser` **implements** `User` and performs real I/O via `UserRepository`
- `LazyUserProxy`, `CachingUserProxy`, `LoggingUserProxy` each **implement** `User`
- `CachingUserProxy` and `LoggingUserProxy` **compose** a `User` reference (their subject can be any `User` — real or another proxy)
- `Post` is a **value object** — readonly, no behavior

---

## [I] Interface Definition

### Public API

```typescript
// Virtual Proxy — constructed from raw fields, no immediate DB query
const user: User = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

console.log(user.name);        // instant — no DB call
await user.getPosts();         // first call: fires DB query
await user.getPosts();         // second call: cached, no DB query

// Caching Proxy — wraps any User (real or proxy)
const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
const cached: User = new CachingUserProxy(real);

await cached.getPosts(); // MISS: calls real.getPosts()
await cached.getPosts(); // HIT: returns cached result
cached.invalidateCache(); // clear; next call hits DB again

// Logging Proxy — wraps any User, records all calls
const logged: User = new LoggingUserProxy(real);
await logged.getPosts(); // forwards + records in audit log
logged.getAuditLog();    // returns copy of recorded entries

// Functional Proxy — generic JS Proxy API, works on any object
const cache = new Map<string, unknown>();
const proxied = createCachingProxy(real, cache);
await proxied.getPosts(); // MISS
await proxied.getPosts(); // HIT
```

### Extension Points

To add a new proxy type (e.g., a Rate-Limiting Proxy):

```typescript
class RateLimitedUserProxy implements User {
  private callTimestamps: number[] = [];
  constructor(
    private readonly subject: User,
    private readonly maxCallsPerSecond = 10,
  ) {}

  get id() { return this.subject.id; }
  get name() { return this.subject.name; }
  get email() { return this.subject.email; }
  getSummary() { return this.subject.getSummary(); }

  async getPosts(): Promise<Post[]> {
    const now = Date.now();
    // Remove timestamps older than 1 second
    this.callTimestamps = this.callTimestamps.filter(t => now - t < 1000);

    if (this.callTimestamps.length >= this.maxCallsPerSecond) {
      throw new Error(`Rate limit exceeded: ${this.maxCallsPerSecond} calls/sec`);
    }

    this.callTimestamps.push(now);
    return this.subject.getPosts();
  }
}

// Inject it transparently — no existing code changes
const rateLimited: User = new RateLimitedUserProxy(cached, 5);
```

The `User` interface, `RealUser`, and all existing proxies are untouched.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Proxy, pp. 207–217):

1. **A remote proxy can hide the fact that an object lives in a different address space.** In Node.js this manifests as a proxy that wraps a gRPC or REST call, making a remote service look like a local object. The proxy handles serialization and error mapping — the client is shielded from network details.
2. **A virtual proxy can perform optimizations.** The LazyUserProxy demonstrates this: by deferring expensive initialization, it avoids work that may never be needed. GoF notes virtual proxies are useful when objects are expensive to create and not always used.
3. **Both local and remote proxies can add bookkeeping.** The LoggingUserProxy adds timing and audit logging without modifying the real subject. This is the "bookkeeping" GoF refers to — counting references, logging accesses, implementing copy-on-write.
4. **Introduction of a level of indirection.** Every proxy call involves an additional object dereference and (for remote proxies) serialization. For pure CPU-bound tight loops, this overhead is real. For I/O-bound operations (database, network), the indirection cost is negligible next to the I/O latency.

### TypeScript-Specific Considerations

- **JS `Proxy` API**: TypeScript/JavaScript provides a built-in `Proxy` object with handler traps (`get`, `set`, `apply`, etc.). This enables a *generic* proxy that intercepts any method call without needing to list every method of the interface. The `createCachingProxy<T>()` function demonstrates this. Trade-off: you lose IDE autocompletion and TypeScript type safety for the intercepted methods inside the handler.
- **Interface-based transparency**: The pattern's transparency guarantee rests on TypeScript's structural typing. A class implementing `User` is interchangeable wherever `User` is expected — regardless of whether it's a proxy or real. Clients declared as `user: User` cannot even call proxy-specific methods like `isLoaded` without a cast — which is the correct encapsulation.
- **Promise sharing for concurrent first-loads**: The `LazyUserProxy` stores `_loading: Promise<Post[]> | undefined`. When `getPosts()` is called concurrently before the first result resolves, both callers await the same promise rather than firing duplicate queries. This is a TypeScript-idiomatic optimization not in the original GoF (which predates async/await).
- **Proxy composition**: Because every proxy variant implements `User`, they compose freely: `new LoggingUserProxy(new CachingUserProxy(new LazyUserProxy(...)))`. The chain is entirely transparent to the client holding a `User` reference.

### Real-World Usage in the Wild

- **TypeORM / MikroORM / Prisma lazy relations**: Every major Node.js ORM implements lazy loading via a virtual proxy. TypeORM's `Relation<T>` wraps entities in a proxy so `user.posts` is not fetched until accessed. MikroORM wraps collection properties in a `Collection` proxy object that fires a SQL query on first iteration.
- **`jest.fn()` / `vi.fn()`**: Test mocks are Logging + Recording Proxies. `vi.fn()` wraps a function and intercepts every call, recording arguments, return values, and call count. `.mockReturnValue()` is a protection proxy — it prevents the real function from being called. The test then asserts on `.mock.calls`.
- **Vue 3 Reactivity System**: Vue 3's `reactive()` function wraps objects in a JS `Proxy`. The `get` trap registers the current effect as a dependency; the `set` trap triggers re-renders. The entire Vue reactivity system is a Proxy-based observer — component templates access proxied state transparently.
- **`http-proxy-middleware` (Express)**: In Node.js backend-for-frontend architectures, this package creates a Remote Proxy: client code calls `req.get('/api/users')`, which the proxy intercepts and forwards to a microservice at a different URL, handling rewrites, auth headers, and error mapping. The Express route handler never knows it's talking to a remote service.
- **SWR / React Query**: These data-fetching libraries implement a Caching + Virtual Proxy over HTTP resources. `useSWR('/api/users')` returns a proxy-like object: accessing `.data` before the fetch resolves returns `undefined` (virtual), caches the result after resolution (caching), and transparently revalidates in the background.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Decorator | Similar structure, different intent | Both wrap an object implementing the same interface. Decorator adds *new behavior* (a new method, extended functionality). Proxy *controls access* to existing behavior (defers, caches, logs, gate-keeps). You can tell them apart by intent: Decorator extends the interface or behavior; Proxy preserves the interface and mediates access. |
| Adapter | Different intent, similar mechanism | Adapter converts one interface to another. Proxy preserves the same interface. If `user: User` before the wrapper and `user: User` after, it's a Proxy. If the input is `LegacyUser` and the output is `User`, it's an Adapter. |
| Facade | Different scope | Facade provides a simplified interface over a subsystem of many objects. Proxy provides exactly the same interface as one object, with controlled access. |
| Flyweight | Complement | A shared, stateless RealSubject can serve as the Flyweight. Multiple Virtual Proxies can reference the same RealSubject, with each proxy holding the per-instance state (e.g., the userId for which to fetch posts). |
| Observer | Complement | A Proxy can notify Observers when a method is called or when data is first loaded. Combine CachingProxy with an event emitter to announce cache invalidations across the system. |

### Key Design Insights

1. **Transparency is the pattern's invariant.** If the client must know it's talking to a proxy to use it correctly, the pattern has failed. `LazyUserProxy` must implement every method of `User` — including methods that seem trivial — to maintain full transparency. A proxy that requires `if (user instanceof LazyUserProxy)` checks at the call site is broken.
2. **Three proxy types solve three different problems.** Virtual = defer expensive creation. Caching = reuse expensive results. Logging = observe without modifying. These are not interchangeable — choose the proxy type that matches the problem, then compose if you need multiple concerns.
3. **Proxy vs. Decorator: intent, not structure.** The GoF themselves note that Decorator and Proxy have nearly identical structures. The distinction is intent: Decorators are assembled by the client to compose behavior; Proxies are substituted by the infrastructure to control access. A caching proxy assembled by a DI container is infrastructure — it's a Proxy. A caching behavior added by the client to extend the object's API is a Decorator.
4. **The JS `Proxy` API enables generic proxies without interface coupling.** The class-based proxies require knowing every method of `User`. For large interfaces or when the proxy logic is truly generic (any async method), the JS `Proxy` API's `get` trap eliminates the per-method boilerplate. Trade it off against the lost type safety.
