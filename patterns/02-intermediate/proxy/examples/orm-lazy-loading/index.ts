/**
 * Proxy Pattern — ORM Lazy-Loading Demo
 *
 * Run: npx tsx patterns/proxy/examples/orm-lazy-loading/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Proxy — eager loading):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   const users = await db.query(`SELECT * FROM users LIMIT 100`);
 *   for (const user of users) {
 *     // 100 additional queries fired automatically — even when posts are never shown:
 *     user.posts = await db.query(`SELECT * FROM posts WHERE user_id = $1`, [user.id]);
 *   }
 *   // 1 + 100 = 101 queries for a page that only displays user names.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Proxy — virtual/lazy loading):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   const users = loadAllUsers();   // 1 query — LazyUserProxy objects, no post load
 *   for (const user of users) {
 *     console.log(user.name);       // 0 extra queries — proxy defers post fetch
 *   }
 *   const posts = await users[0].getPosts(); // 1 query — only when actually needed
 *   // Total: 2 queries instead of 101.
 */

import { RealUser } from '../../src/proxy.js';
import {
  LazyUserProxy,
  CachingUserProxy,
  LoggingUserProxy,
  createCachingProxy,
} from './proxies/index.js';
import { createQueryTracker, SEED_USERS } from './services/index.js';
import { printSection, printScenario, printObservation, printBullet } from './utils/index.js';
import type { User } from './types/index.js';

// ─────────────────────────────────────────────────────────────────────────────
// main
// ─────────────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  printSection('Proxy Pattern — ORM Lazy-Loading Example');

  // Each scenario gets a fresh tracker so query counts never bleed across scenarios.
  let tracker = createQueryTracker();

  // ── Scenario 1: Anti-pattern — eager loading causes N+1 queries ─────────────

  printScenario('Scenario 1: ANTI-PATTERN — Eager loading causes N+1 queries');
  console.log('   Loading 3 users and immediately fetching their posts:\n');

  tracker.resetCount();

  const eagerUsers: User[] = [];
  for (const seed of SEED_USERS) {
    const user = new RealUser(seed.id, seed.name, seed.email, tracker.db);
    await user.getPosts(); // Eager: hits DB on creation
    eagerUsers.push(user);
  }

  console.log('\n   Displaying user names only (posts not shown):');
  for (const user of eagerUsers) {
    printBullet(user.name);
  }

  printObservation('\n   Total DB queries', tracker.getCount());
  console.log('   All post queries were WASTED — posts were never displayed.');

  // ── Scenario 2: Virtual Proxy — lazy loading (the fix) ──────────────────────

  printScenario('Scenario 2: VIRTUAL PROXY — Lazy loading defers posts until needed');
  console.log('   Creating 3 LazyUserProxy objects — no DB calls for posts:\n');

  tracker = createQueryTracker();

  const lazyUsers: User[] = SEED_USERS.map(
    seed => new LazyUserProxy(seed.id, seed.name, seed.email, tracker.db),
  );

  printObservation('   DB queries after creating proxies', tracker.getCount());

  console.log('\n   Displaying user names only (same operation as Scenario 1):');
  for (const user of lazyUsers) {
    printBullet(user.name);
  }
  printObservation('\n   DB queries after displaying names', tracker.getCount());

  console.log('\n   Accessing posts for Alice only (featured user on homepage):');
  const alicePosts = await lazyUsers[0].getPosts();
  console.log(`\n   Alice has ${alicePosts.length} posts:`);
  for (const post of alicePosts) {
    printBullet(`"${post.title}"`);
  }

  printObservation('\n   DB queries after loading Alice posts', tracker.getCount());
  console.log(`   Savings: ${SEED_USERS.length - 1} unnecessary queries avoided`);

  console.log('\n   Accessing Alice\'s posts again (second render — should reuse cache):');
  const alicePostsAgain = await lazyUsers[0].getPosts();
  printObservation('   Posts returned', alicePostsAgain.length);
  printObservation('   DB queries (unchanged)', tracker.getCount());

  // ── Scenario 3: Caching Proxy ────────────────────────────────────────────────

  printScenario('Scenario 3: CACHING PROXY — DB hit at most once per session');
  console.log('   Wrapping a RealUser with CachingUserProxy:\n');

  tracker = createQueryTracker();

  const realCarol = new RealUser('u-003', 'Carol Kim', 'carol@example.com', tracker.db);
  const cachedCarol = new CachingUserProxy(realCarol);

  console.log('   First call to getPosts() — cache miss, hits DB:');
  const carolPosts1 = await cachedCarol.getPosts();
  printObservation('   Posts returned', carolPosts1.length);
  printObservation('   DB queries', tracker.getCount());

  console.log('\n   Second call — cache hit, no DB:');
  const carolPosts2 = await cachedCarol.getPosts();
  printObservation('   Posts returned', carolPosts2.length);
  printObservation('   DB queries (unchanged)', tracker.getCount());

  console.log('\n   Third call — still cached:');
  const carolPosts3 = await cachedCarol.getPosts();
  printObservation('   Posts returned', carolPosts3.length);
  printObservation('   DB queries (unchanged)', tracker.getCount());

  printObservation(
    '\n   fetchCount (real subject calls for 3 getPosts invocations)',
    cachedCarol.fetchCount,
  );

  console.log('\n   Simulating a new post being published — invalidate cache:');
  cachedCarol.invalidateCache();
  const carolPostsRefreshed = await cachedCarol.getPosts();
  printObservation('   Re-fetched posts', carolPostsRefreshed.length);
  printObservation('   DB queries after invalidation', tracker.getCount());

  // ── Scenario 4: Logging Proxy ────────────────────────────────────────────────

  printScenario('Scenario 4: LOGGING PROXY — every method call audited transparently');
  console.log('   Wrapping Alice\'s RealUser with LoggingUserProxy:\n');

  tracker = createQueryTracker();

  const realAlice = new RealUser('u-001', 'Alice Chen', 'alice@example.com', tracker.db);
  const loggedAlice = new LoggingUserProxy(realAlice);

  const summary = loggedAlice.getSummary();
  printObservation('\n   getSummary() returned', `"${summary}"`);

  const aliceFreshPosts = await loggedAlice.getPosts();
  printObservation('\n   getPosts() returned', `${aliceFreshPosts.length} posts`);

  console.log('\n   Full audit log:');
  for (const entry of loggedAlice.getAuditLog()) {
    console.log(`     ${entry}`);
  }

  // ── Scenario 5: Proxy composition ────────────────────────────────────────────

  printScenario('Scenario 5: PROXY COMPOSITION — logging -> caching -> real');
  console.log('   Multiple proxy layers stacked transparently:\n');

  tracker = createQueryTracker();

  const realBob   = new RealUser('u-002', 'Bob Tanaka', 'bob@example.com', tracker.db);
  const cachedBob = new CachingUserProxy(realBob);   // layer 2: caching
  const loggedBob = new LoggingUserProxy(cachedBob); // layer 1: logging

  // Client sees only the User interface — completely unaware of the proxy stack
  const bob: User = loggedBob;

  printObservation('   bob.name', `"${bob.name}"`);

  await bob.getPosts(); // logged -> caching (miss) -> real -> DB
  await bob.getPosts(); // logged -> caching (HIT) -> no real call

  printObservation('\n   DB queries made (expected 1, caching worked)', tracker.getCount());
  console.log('   LoggingProxy intercepted both calls (see audit output above)');

  // ── Scenario 6: Functional Proxy (JS Proxy API) ───────────────────────────────

  printScenario('Scenario 6: FUNCTIONAL PROXY (JS Proxy API)');
  console.log('   Generic caching proxy — works on any object with async methods:\n');

  tracker = createQueryTracker();

  const realUser  = new RealUser('u-001', 'Alice Chen', 'alice@example.com', tracker.db);
  const sharedCache = new Map<string, unknown>();
  const genericProxy = createCachingProxy(realUser, sharedCache);

  console.log('   Non-function properties pass through directly:');
  printObservation('   genericProxy.name', `"${genericProxy.name}"`);
  printObservation('   DB queries (zero — property access, not a method call)', tracker.getCount());

  console.log('\n   Calling getPosts() three times via generic proxy:');
  await genericProxy.getPosts(); // MISS
  await genericProxy.getPosts(); // HIT
  await genericProxy.getPosts(); // HIT

  printObservation('\n   DB queries (expected 1 despite 3 calls)', tracker.getCount());
  printObservation('   Cache entries (keyed by "getPosts:[]")', sharedCache.size);

  // ── Summary ───────────────────────────────────────────────────────────────────

  printSection('Summary');
  console.log('  Virtual Proxy  : delays DB load until first access (N+1 fix)');
  console.log('  Caching Proxy  : memoizes results, DB hit at most once per lifecycle');
  console.log('  Logging Proxy  : audits every call transparently');
  console.log('  Composition    : stack proxies for combined behaviour');
  console.log('  JS Proxy API   : generic interception without interface coupling');
  console.log('\n  In all cases client code uses only the User interface —');
  console.log('  it cannot tell whether it holds a RealUser or a proxy.');
  console.log('  The proxies are transparent. That is the pattern\'s power.');
  console.log('═'.repeat(63));
}

main().catch(console.error);
