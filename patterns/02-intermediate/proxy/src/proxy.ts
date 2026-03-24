/**
 * Proxy Pattern — Lazy-Loading ORM Entity
 *
 * Intent (GoF): Provide a surrogate or placeholder for another object to
 * control access to it.
 *
 * Participants:
 *   - User              : the Subject interface (real + proxy share this contract)
 *   - RealUser          : the RealSubject — performs actual database operations
 *   - LazyUserProxy     : Virtual Proxy — delays loading `posts` until first access
 *   - CachingUserProxy  : Caching Proxy — memoizes `getPosts()` results
 *   - LoggingUserProxy  : Protection/Logging Proxy — audits every method call
 *   - UserRepository    : interface for fetching Users (used by proxies to load)
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

export interface Post {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly publishedAt: Date;
}

// ─── Subject interface ────────────────────────────────────────────────────────

/**
 * User — the Subject interface.
 *
 * Both RealUser and all proxy variants implement this interface.
 * Client code depends only on this contract — it cannot tell whether it
 * holds a real User or a proxy. This transparency is the Proxy's core property.
 */
export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;

  /**
   * Fetch the user's posts.
   * On a RealUser, this hits the database immediately.
   * On a LazyUserProxy, the database is not hit until this method is first called.
   * On a CachingUserProxy, the database is hit at most once regardless of call count.
   */
  getPosts(): Promise<Post[]>;

  /**
   * Get a summary of the user — id and name only.
   * Does NOT require loading posts — used to test that proxies don't
   * trigger unnecessary loading when only basic fields are needed.
   */
  getSummary(): string;
}

// ─── Repository interface ─────────────────────────────────────────────────────

/**
 * UserRepository — the interface through which proxies fetch real data.
 *
 * Both the application and the proxy depend on this abstraction.
 * In production this talks to PostgreSQL; in tests it's a simple in-memory store.
 */
export interface UserRepository {
  /** Load a User by id. Returns undefined if not found. */
  findById(id: string): Promise<RealUser | undefined>;

  /** Load posts for a given user id */
  findPostsByUserId(userId: string): Promise<Post[]>;
}

// ─── RealSubject ──────────────────────────────────────────────────────────────

/**
 * RealUser — the RealSubject.
 *
 * Performs actual work: holds user data and fetches posts from the repository.
 * Client code uses this class directly only when lazy-loading is not needed.
 * When lazy-loading IS needed, clients use a LazyUserProxy instead — which looks
 * identical from the outside (same User interface).
 */
export class RealUser implements User {
  readonly id: string;
  readonly name: string;
  readonly email: string;

  constructor(
    id: string,
    name: string,
    email: string,
    private readonly repo: UserRepository,
  ) {
    this.id = id;
    this.name = name;
    this.email = email;
  }

  /**
   * Fetch posts from the repository.
   * Every call hits the database — no caching.
   */
  async getPosts(): Promise<Post[]> {
    console.log(`[RealUser:${this.id}] Fetching posts from database`);
    return this.repo.findPostsByUserId(this.id);
  }

  getSummary(): string {
    return `User(${this.id}, ${this.name})`;
  }
}

// ─── Virtual Proxy: LazyUserProxy ────────────────────────────────────────────

/**
 * LazyUserProxy — Virtual Proxy.
 *
 * The key ORM N+1 problem solver.
 *
 * When you load a list of 100 users, you do NOT want 100 automatic `getPosts()`
 * database queries firing in the constructor or at load time (eager loading).
 * This proxy loads the user's basic fields immediately but defers `getPosts()`
 * until the caller actually invokes it.
 *
 * The proxy implements the same `User` interface as `RealUser` — client code
 * cannot tell the difference. The deferral is completely transparent.
 */
export class LazyUserProxy implements User {
  readonly id: string;
  readonly name: string;
  readonly email: string;

  private _posts: Post[] | undefined = undefined;
  private _loading: Promise<Post[]> | undefined = undefined;

  constructor(
    id: string,
    name: string,
    email: string,
    private readonly repo: UserRepository,
  ) {
    this.id = id;
    this.name = name;
    this.email = email;
  }

  /**
   * Lazy-load posts on first access.
   * Subsequent calls return the cached result without a second database query.
   * Concurrent calls during the first load share the same promise (no duplicate queries).
   */
  async getPosts(): Promise<Post[]> {
    if (this._posts !== undefined) {
      console.log(`[LazyUserProxy:${this.id}] Returning cached posts (no DB call)`);
      return this._posts;
    }

    if (!this._loading) {
      console.log(`[LazyUserProxy:${this.id}] First access — triggering database load`);
      this._loading = this.repo.findPostsByUserId(this.id).then((posts) => {
        this._posts = posts;
        return posts;
      });
    }

    return this._loading;
  }

  getSummary(): string {
    return `LazyUser(${this.id}, ${this.name})`;
  }

  /** Returns true if posts have been loaded — useful for testing and debugging */
  get isLoaded(): boolean {
    return this._posts !== undefined;
  }
}

// ─── Caching Proxy: CachingUserProxy ──────────────────────────────────────────

/**
 * CachingUserProxy — Caching Proxy.
 *
 * Wraps a real User (already fetched) and caches the result of `getPosts()`
 * so the database is hit at most once, even if `getPosts()` is called many times
 * by different parts of the application within the same request lifecycle.
 *
 * Difference from LazyUserProxy:
 *   - LazyUserProxy also defers the initial User load (it constructs from raw fields).
 *   - CachingUserProxy wraps an already-resolved User, adding only the cache layer.
 */
export class CachingUserProxy implements User {
  private _cachedPosts: Post[] | undefined = undefined;
  private _fetchCount = 0;

  /** Expose the underlying subject for inspection (useful in tests) */
  readonly subject: User;

  constructor(subject: User) {
    this.subject = subject;
  }

  get id(): string { return this.subject.id; }
  get name(): string { return this.subject.name; }
  get email(): string { return this.subject.email; }

  /**
   * Forward to subject on first call; return cached result on subsequent calls.
   * The subject's `getPosts()` (which may itself be expensive) is called at most once.
   */
  async getPosts(): Promise<Post[]> {
    if (this._cachedPosts !== undefined) {
      console.log(`[CachingProxy:${this.id}] Cache HIT — returning without DB call`);
      return this._cachedPosts;
    }

    console.log(`[CachingProxy:${this.id}] Cache MISS — forwarding to subject`);
    this._fetchCount++;
    this._cachedPosts = await this.subject.getPosts();
    return this._cachedPosts;
  }

  getSummary(): string {
    return `CachedUser(${this.subject.getSummary()})`;
  }

  /** How many times has getPosts() been forwarded to the real subject */
  get fetchCount(): number { return this._fetchCount; }

  /** Invalidate the cache (e.g., after a post is created) */
  invalidateCache(): void {
    console.log(`[CachingProxy:${this.id}] Cache invalidated`);
    this._cachedPosts = undefined;
  }
}

// ─── Logging Proxy: LoggingUserProxy ─────────────────────────────────────────

/**
 * LoggingUserProxy — Protection / Logging Proxy.
 *
 * Transparently wraps any User and logs every method call with timing.
 * Used for auditing, debugging, or performance monitoring without modifying
 * the RealSubject or any other proxy.
 *
 * This demonstrates the Proxy's ability to add cross-cutting concerns
 * (logging, timing) without the subject knowing about it — and without
 * the client knowing the proxy is there.
 */
export class LoggingUserProxy implements User {
  private readonly log: string[] = [];

  constructor(private readonly subject: User) {}

  get id(): string { return this.subject.id; }
  get name(): string { return this.subject.name; }
  get email(): string { return this.subject.email; }

  async getPosts(): Promise<Post[]> {
    const start = Date.now();
    this.record('getPosts', 'called');

    const posts = await this.subject.getPosts();
    const elapsed = Date.now() - start;

    this.record('getPosts', `returned ${posts.length} posts in ${elapsed}ms`);
    return posts;
  }

  getSummary(): string {
    this.record('getSummary', 'called');
    const result = this.subject.getSummary();
    this.record('getSummary', `returned "${result}"`);
    return result;
  }

  /** Return a copy of the audit log */
  getAuditLog(): readonly string[] {
    return [...this.log];
  }

  private record(method: string, detail: string): void {
    const entry = `[${new Date().toISOString()}] User(${this.id}).${method}: ${detail}`;
    this.log.push(entry);
    console.log(`[LoggingProxy] ${entry}`);
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * createCachingProxy<T> — Functional Proxy using the JavaScript Proxy API.
 *
 * TypeScript/JavaScript has a built-in `Proxy` object that intercepts property
 * accesses and method calls at the language level. Unlike the class-based
 * proxies above (which implement the interface explicitly), this variant
 * intercepts any method call dynamically using a `get` trap.
 *
 * This is the "meta-programming" approach to Proxy — no need to list every
 * method of the interface. The trap catches all method accesses and wraps
 * any that return Promises with a cache layer.
 *
 * Trade-off: the class-based approach is explicit, type-safe, and easy to
 * trace in a debugger. The JS Proxy approach is generic and requires no
 * interface knowledge, but loses IDE support for the intercepted methods.
 *
 * @param target  The real object to proxy
 * @param cache   A shared Map used to store results by method name
 */
export function createCachingProxy<T extends object>(
  target: T,
  cache: Map<string, unknown> = new Map(),
): T {
  return new Proxy(target, {
    get(obj, prop: string) {
      const value = (obj as Record<string, unknown>)[prop];

      // Only intercept async functions (methods returning Promise)
      if (typeof value !== 'function') {
        return value;
      }

      return async (...args: unknown[]): Promise<unknown> => {
        const cacheKey = `${prop}:${JSON.stringify(args)}`;

        if (cache.has(cacheKey)) {
          console.log(`[JS Proxy] Cache HIT for ${String(prop)}(${JSON.stringify(args)})`);
          return cache.get(cacheKey);
        }

        console.log(`[JS Proxy] Cache MISS for ${String(prop)}(${JSON.stringify(args)}) — calling real method`);
        // eslint-disable-next-line @typescript-eslint/ban-types
        const result = await (value as Function).apply(obj, args);
        cache.set(cacheKey, result);
        return result;
      };
    },
  });
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

/** In-memory repository for the demo */
class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, { id: string; name: string; email: string }>([
    ['u-1', { id: 'u-1', name: 'Alice', email: 'alice@example.com' }],
    ['u-2', { id: 'u-2', name: 'Bob', email: 'bob@example.com' }],
  ]);

  private readonly posts = new Map<string, Post[]>([
    ['u-1', [
      { id: 'p-1', title: 'Builder Pattern', content: 'Step-by-step construction...', publishedAt: new Date('2024-01-10') },
      { id: 'p-2', title: 'Proxy Pattern', content: 'Control access to objects...', publishedAt: new Date('2024-02-15') },
    ]],
    ['u-2', [
      { id: 'p-3', title: 'Observer Pattern', content: 'Subscribe to events...', publishedAt: new Date('2024-03-01') },
    ]],
  ]);

  async findById(id: string): Promise<RealUser | undefined> {
    const data = this.users.get(id);
    if (!data) return undefined;
    return new RealUser(data.id, data.name, data.email, this);
  }

  async findPostsByUserId(userId: string): Promise<Post[]> {
    // Simulate async database latency
    await new Promise(r => setTimeout(r, 10));
    return this.posts.get(userId) ?? [];
  }
}

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Proxy Pattern Demo — Lazy-Loading ORM Entity');
  console.log('═══════════════════════════════════════════════════════');

  const repo = new InMemoryUserRepository();

  // ── Virtual Proxy — lazy loading ──────────────────────────────────────────

  console.log('\n── Virtual Proxy: Lazy Loading ──────────────────────');
  const lazyAlice = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

  console.log('Accessing name (no DB query):', lazyAlice.name);
  console.log('getSummary() (no DB query):', lazyAlice.getSummary());
  console.log('Posts loaded?', lazyAlice.isLoaded); // false

  const posts = await lazyAlice.getPosts(); // ← first DB call
  console.log(`Loaded ${posts.length} posts:`, posts.map(p => p.title));
  console.log('Posts loaded?', lazyAlice.isLoaded); // true

  await lazyAlice.getPosts(); // second call — no new DB query (cached internally)

  // ── Caching Proxy ─────────────────────────────────────────────────────────

  console.log('\n── Caching Proxy ────────────────────────────────────');
  const realBob = await repo.findById('u-2');
  if (realBob) {
    const cachedBob = new CachingUserProxy(realBob);

    const call1 = await cachedBob.getPosts(); // MISS — hits database
    const call2 = await cachedBob.getPosts(); // HIT — returns cache
    const call3 = await cachedBob.getPosts(); // HIT

    console.log(`DB calls made: ${cachedBob.fetchCount} (expected: 1)`);
    console.log(`All results equal: ${call1 === call2 && call2 === call3}`);

    cachedBob.invalidateCache();
    await cachedBob.getPosts(); // MISS again after invalidation
    console.log(`DB calls after invalidate: ${cachedBob.fetchCount} (expected: 2)`);
  }

  // ── Logging Proxy ─────────────────────────────────────────────────────────

  console.log('\n── Logging Proxy ────────────────────────────────────');
  const realAlice = await repo.findById('u-1');
  if (realAlice) {
    const loggedAlice = new LoggingUserProxy(realAlice);

    loggedAlice.getSummary();
    await loggedAlice.getPosts();

    console.log('\nAudit log:', loggedAlice.getAuditLog());
  }

  // ── Functional (JS Proxy API) ─────────────────────────────────────────────

  console.log('\n── Functional Proxy (JS Proxy API) ──────────────────');
  const realUser = await repo.findById('u-1');
  if (realUser) {
    const cache = new Map<string, unknown>();
    const proxied = createCachingProxy(realUser, cache);

    await proxied.getPosts(); // MISS
    await proxied.getPosts(); // HIT
    await proxied.getPosts(); // HIT

    console.log(`Cache size after 3 calls: ${cache.size} (expected: 1)`);
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: Client code uses the User interface');
  console.log('  throughout. It never knows whether it holds a RealUser,');
  console.log('  a LazyUserProxy, a CachingUserProxy, or a LoggingUserProxy.');
  console.log('  The proxies are transparent — that is the pattern\'s power.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
