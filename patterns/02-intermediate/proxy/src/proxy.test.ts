import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  RealUser,
  LazyUserProxy,
  CachingUserProxy,
  LoggingUserProxy,
  createCachingProxy,
  type User,
  type UserRepository,
  type Post,
} from './proxy.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const POST_A: Post = {
  id: 'p-001',
  title: 'Builder Pattern',
  content: 'Step-by-step construction...',
  publishedAt: new Date('2024-01-10'),
};

const POST_B: Post = {
  id: 'p-002',
  title: 'Proxy Pattern',
  content: 'Control access to objects...',
  publishedAt: new Date('2024-02-15'),
};

const POSTS = [POST_A, POST_B];

/** Creates a mock UserRepository where findPostsByUserId returns the given posts */
function makeMockRepo(posts: Post[] = POSTS): UserRepository & { callCount: number } {
  let callCount = 0;

  const repo = {
    get callCount() { return callCount; },

    async findById(id: string) {
      const r = new RealUser(id, 'Alice', 'alice@example.com', repo);
      return r;
    },

    async findPostsByUserId(_userId: string): Promise<Post[]> {
      callCount++;
      return [...posts];
    },
  };

  return repo;
}

// ─── Test 1: Lazy Loading — posts deferred until first getPosts() call ─────────

describe('Proxy: LazyUserProxy — virtual proxy defers database load', () => {
  it('exposes id, name, email without triggering a database call', () => {
    const repo = makeMockRepo();
    const proxy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    // Accessing basic fields must NOT trigger any repository call
    expect(proxy.id).toBe('u-1');
    expect(proxy.name).toBe('Alice');
    expect(proxy.email).toBe('alice@example.com');
    expect(repo.callCount).toBe(0);
  });

  it('getSummary() does not trigger a database call', () => {
    const repo = makeMockRepo();
    const proxy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    proxy.getSummary();

    expect(repo.callCount).toBe(0);
    expect(proxy.isLoaded).toBe(false);
  });

  it('getPosts() triggers exactly one database call on first access', async () => {
    const repo = makeMockRepo();
    const proxy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    expect(repo.callCount).toBe(0);
    const posts = await proxy.getPosts();
    expect(repo.callCount).toBe(1);
    expect(posts).toHaveLength(2);
    expect(posts[0].title).toBe('Builder Pattern');
  });

  it('second getPosts() call returns cached result without a second DB call', async () => {
    const repo = makeMockRepo();
    const proxy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    const first = await proxy.getPosts();
    const second = await proxy.getPosts();
    const third = await proxy.getPosts();

    expect(repo.callCount).toBe(1);       // only ONE database call ever
    expect(first).toBe(second);           // same reference (cached)
    expect(second).toBe(third);
  });

  it('isLoaded is false before first getPosts(), true afterwards', async () => {
    const repo = makeMockRepo();
    const proxy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    expect(proxy.isLoaded).toBe(false);
    await proxy.getPosts();
    expect(proxy.isLoaded).toBe(true);
  });

  it('concurrent getPosts() calls share the same promise — no duplicate DB queries', async () => {
    const repo = makeMockRepo();
    const proxy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    // Fire three concurrent calls before any of them resolves
    const [r1, r2, r3] = await Promise.all([
      proxy.getPosts(),
      proxy.getPosts(),
      proxy.getPosts(),
    ]);

    expect(repo.callCount).toBe(1);   // only one query despite concurrent calls
    expect(r1).toEqual(r2);
    expect(r2).toEqual(r3);
  });

  it('implements the User interface — client code cannot distinguish proxy from real', () => {
    const repo = makeMockRepo();
    const proxy: User = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);

    // Type-level check: LazyUserProxy satisfies User
    expect(typeof proxy.getPosts).toBe('function');
    expect(typeof proxy.getSummary).toBe('function');
    expect(proxy.id).toBe('u-1');
  });
});

// ─── Test 2: Caching Proxy — wraps a subject and memoizes results ──────────────

describe('Proxy: CachingUserProxy — caches getPosts() result, hits DB at most once', () => {
  it('forwards getPosts() to subject on first call (cache miss)', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const cached = new CachingUserProxy(real);

    const posts = await cached.getPosts();

    expect(repo.callCount).toBe(1);
    expect(posts).toHaveLength(POSTS.length);
    expect(cached.fetchCount).toBe(1);
  });

  it('returns cached result without DB call on subsequent getPosts() calls', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const cached = new CachingUserProxy(real);

    const r1 = await cached.getPosts();
    const r2 = await cached.getPosts();
    const r3 = await cached.getPosts();

    expect(repo.callCount).toBe(1);       // DB called exactly once
    expect(cached.fetchCount).toBe(1);
    expect(r1).toBe(r2);                  // same array reference
    expect(r2).toBe(r3);
  });

  it('invalidateCache() forces a fresh DB call on next getPosts()', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const cached = new CachingUserProxy(real);

    await cached.getPosts();             // first load
    cached.invalidateCache();
    await cached.getPosts();             // second load after invalidation

    expect(repo.callCount).toBe(2);
    expect(cached.fetchCount).toBe(2);
  });

  it('exposes id, name, email from the wrapped subject', () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-42', 'Bob', 'bob@example.com', repo);
    const cached = new CachingUserProxy(real);

    expect(cached.id).toBe('u-42');
    expect(cached.name).toBe('Bob');
    expect(cached.email).toBe('bob@example.com');
    expect(repo.callCount).toBe(0);   // fields accessed without any DB call
  });

  it('can wrap a LazyUserProxy — proxy of a proxy is transparent', async () => {
    const repo = makeMockRepo();
    const lazy = new LazyUserProxy('u-1', 'Alice', 'alice@example.com', repo);
    const cached = new CachingUserProxy(lazy); // proxy wrapping a proxy

    const posts = await cached.getPosts();

    expect(posts).toHaveLength(POSTS.length);
    expect(repo.callCount).toBe(1);  // LazyUserProxy fetched once, CachingProxy cached it
  });
});

// ─── Test 3: Logging Proxy — audits every method call ────────────────────────

describe('Proxy: LoggingUserProxy — transparent auditing of all method calls', () => {
  it('records getSummary() in the audit log', () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const logged = new LoggingUserProxy(real);

    logged.getSummary();

    const auditLog = logged.getAuditLog();
    expect(auditLog.length).toBeGreaterThanOrEqual(1);
    expect(auditLog.some(entry => entry.includes('getSummary'))).toBe(true);
  });

  it('records getPosts() with result count in audit log', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const logged = new LoggingUserProxy(real);

    await logged.getPosts();

    const auditLog = logged.getAuditLog();
    expect(auditLog.some(entry => entry.includes('getPosts'))).toBe(true);
    // The log should mention the number of posts returned
    expect(auditLog.some(entry => entry.includes(`${POSTS.length} posts`))).toBe(true);
  });

  it('still returns the correct data — logging is transparent to results', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const logged = new LoggingUserProxy(real);

    const posts = await logged.getPosts();
    const summary = logged.getSummary();

    expect(posts).toHaveLength(POSTS.length);
    expect(summary).toBeTruthy();
    expect(logged.id).toBe('u-1');
    expect(logged.name).toBe('Alice');
  });

  it('audit log is isolated — each call appends, getAuditLog() returns a copy', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const logged = new LoggingUserProxy(real);

    logged.getSummary();
    const logBefore = logged.getAuditLog();
    await logged.getPosts();
    const logAfter = logged.getAuditLog();

    // Returned copy should not grow retroactively
    expect(logBefore.length).toBeLessThan(logAfter.length);
    // Mutating the returned copy should not affect internal state
    (logBefore as string[]).push('injected');
    expect(logged.getAuditLog()).not.toContain('injected');
  });

  it('can be composed with CachingProxy — logging wraps caching transparently', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const cached = new CachingUserProxy(real);
    const logged = new LoggingUserProxy(cached); // logging wraps caching

    await logged.getPosts(); // MISS in cache — goes to real
    await logged.getPosts(); // HIT in cache — no real call

    expect(repo.callCount).toBe(1);  // DB called only once (caching worked)
    const log = logged.getAuditLog();
    expect(log.filter(e => e.includes('getPosts')).length).toBeGreaterThanOrEqual(2);
  });
});

// ─── Test 4: Functional Proxy (JS Proxy API) ──────────────────────────────────

describe('Proxy: createCachingProxy — functional generic proxy using JS Proxy API', () => {
  it('caches async method results by method name + arguments', async () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const cache = new Map<string, unknown>();
    const proxied = createCachingProxy(real, cache);

    await proxied.getPosts();  // MISS
    await proxied.getPosts();  // HIT
    await proxied.getPosts();  // HIT

    expect(repo.callCount).toBe(1);
    expect(cache.size).toBe(1);
  });

  it('stores cache per unique (method + args) key', async () => {
    // Create a target with two async methods for testing
    const target = {
      async fetchA(): Promise<string> { return 'result-a'; },
      async fetchB(): Promise<string> { return 'result-b'; },
    };

    const fetchASpy = vi.spyOn(target, 'fetchA');
    const fetchBSpy = vi.spyOn(target, 'fetchB');

    const cache = new Map<string, unknown>();
    const proxied = createCachingProxy(target, cache);

    await proxied.fetchA();
    await proxied.fetchA();
    await proxied.fetchB();
    await proxied.fetchB();

    expect(fetchASpy).toHaveBeenCalledTimes(1);
    expect(fetchBSpy).toHaveBeenCalledTimes(1);
    expect(cache.size).toBe(2); // one entry per method
  });

  it('non-function properties pass through without interception', () => {
    const repo = makeMockRepo();
    const real = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const cache = new Map<string, unknown>();
    const proxied = createCachingProxy(real, cache);

    // Accessing non-function properties should work normally
    expect(proxied.id).toBe('u-1');
    expect(proxied.name).toBe('Alice');
    expect(proxied.email).toBe('alice@example.com');
    expect(repo.callCount).toBe(0); // no DB calls from property access
  });

  it('cache can be shared across multiple proxied instances', async () => {
    const repo = makeMockRepo();

    const real1 = new RealUser('u-1', 'Alice', 'alice@example.com', repo);
    const real2 = new RealUser('u-1', 'Alice', 'alice@example.com', repo);

    const sharedCache = new Map<string, unknown>();
    const proxied1 = createCachingProxy(real1, sharedCache);
    const proxied2 = createCachingProxy(real2, sharedCache);

    await proxied1.getPosts(); // MISS — populates shared cache
    await proxied2.getPosts(); // HIT — same key, same cache

    // Only one real call despite two different proxy instances
    expect(repo.callCount).toBe(1);
    expect(sharedCache.size).toBe(1);
  });
});
