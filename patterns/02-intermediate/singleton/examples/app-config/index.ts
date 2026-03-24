/**
 * Singleton Pattern — App Config Example
 *
 * Run: npx tsx patterns/singleton/examples/app-config/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Singleton):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   // In database.service.ts:
 *   const config = new AppConfigSingleton();
 *   await config.initialize();           // loads env vars + remote flags
 *   const dbHost = config.get('database').host;
 *
 *   // In auth.service.ts (different file, same process):
 *   const config2 = new AppConfigSingleton();
 *   await config2.initialize();          // loads AGAIN — double cost, race risk
 *   const apiUrl = config2.get('apiBaseUrl');
 *
 * Problems with multiple instances:
 *   1. Remote config loaded N times (N = number of modules) — slow startup
 *   2. If remote config changes between loads, modules see different values
 *      (DatabaseService sees featureFlags.darkMode = false,
 *       AuthService sees featureFlags.darkMode = true — incoherent state)
 *   3. No single source of truth — debugging config issues requires checking
 *      which instance a module holds
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Singleton):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * One instance, initialized once, shared by all modules.
 * Any module that calls AppConfigSingleton.getInstance() gets the same snapshot.
 * The snapshot is frozen at initialization time — no subsequent mutations.
 */

import { AppConfigSingleton } from './config/index.js';
import { DatabaseService, AuthService, LoggingService } from './services/index.js';
import { separator } from './utils/index.js';

async function main(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  Singleton Pattern — Application Config Store');
  console.log('═══════════════════════════════════════════════════════════');

  // ── Scene 1: Classic OOP Singleton — one instance across all modules ────────

  separator('Scene 1: OOP Singleton — three services, one config instance');

  AppConfigSingleton._resetForTesting();

  // Composition root: the ONLY place in the app where getInstance() is called
  // with the concrete class name. All services receive IConfigStore via injection.
  const configStore = AppConfigSingleton.getInstance();

  console.log('\n  Bootstrapping application config (simulates async startup)...');
  await configStore.initialize({
    environment: 'development',
    apiBaseUrl: 'https://api.dev.example.com',
    logLevel: 'debug',
    features: {
      darkMode: true,
      betaFeatures: false,
      maintenanceMode: false,
    },
  });

  console.log('\n  Wiring services with the same singleton instance...');
  const dbService   = new DatabaseService(configStore);
  const authService = new AuthService(configStore);
  const logService  = new LoggingService(configStore);

  console.log('\n  DatabaseService using config:');
  dbService.connect();
  console.log(`  Status: ${dbService.status()}`);

  console.log('\n  AuthService using config:');
  authService.logEnvironment();

  console.log('\n  LoggingService using config:');
  logService.log('All services share the same config snapshot.');

  // ── Scene 2: Reference identity ─────────────────────────────────────────────

  separator('Scene 2: Reference identity — getInstance() always returns the same object');

  const ref1 = AppConfigSingleton.getInstance();
  const ref2 = AppConfigSingleton.getInstance();
  const ref3 = AppConfigSingleton.getInstance();

  console.log(`\n  ref1 === ref2: ${ref1 === ref2}`);   // true
  console.log(`  ref2 === ref3: ${ref2 === ref3}`);     // true
  console.log(`  All three references share one snapshot:`);
  console.log(`    environment: ${ref1.get('environment')}`);
  console.log(`    logLevel:    ${ref3.get('logLevel')}`);

  // ── Scene 3: Lazy initialization ────────────────────────────────────────────

  separator('Scene 3: Lazy initialization — created on first getInstance(), not at import');

  AppConfigSingleton._resetForTesting();

  const lazyStore = AppConfigSingleton.getInstance();
  console.log(`\n  After getInstance() but before initialize():`);
  console.log(`  isLoaded(): ${lazyStore.isLoaded()}`);  // false — lazy

  await lazyStore.initialize({ environment: 'staging', logLevel: 'warn' });
  console.log(`\n  After initialize():`);
  console.log(`  isLoaded():    ${lazyStore.isLoaded()}`);  // true
  console.log(`  environment:   ${lazyStore.get('environment')}`);

  // ── Scene 4: Idempotent initialization ──────────────────────────────────────

  separator('Scene 4: Idempotent initialize() — second call is a safe no-op');

  AppConfigSingleton._resetForTesting();
  const idempotentStore = AppConfigSingleton.getInstance();

  console.log('\n  First initialize() (sets environment to "production"):');
  await idempotentStore.initialize({ environment: 'production', logLevel: 'error' });
  console.log(`  environment: ${idempotentStore.get('environment')}`);

  console.log('\n  Second initialize() with different overrides (should be ignored):');
  await idempotentStore.initialize({ environment: 'test', logLevel: 'debug' });
  console.log(`  environment: ${idempotentStore.get('environment')}`);  // still 'production'
  console.log(`  logLevel:    ${idempotentStore.get('logLevel')}`);      // still 'error'
  console.log('\n  Values unchanged — idempotent confirmed.');

  // ── Scene 5: Maintenance mode ────────────────────────────────────────────────

  separator('Scene 5: Feature flag — maintenanceMode blocks database connections');

  AppConfigSingleton._resetForTesting();
  const maintenanceStore = AppConfigSingleton.getInstance();
  await maintenanceStore.initialize({
    environment: 'production',
    features: { darkMode: false, betaFeatures: false, maintenanceMode: true },
  });

  const maintenanceDb = new DatabaseService(maintenanceStore);
  console.log(`\n  DatabaseService status: ${maintenanceDb.status()}`);
  console.log(`  isMaintenanceMode():    ${maintenanceDb.isMaintenanceMode()}`);

  // ── Scene 6: Testing isolation — _resetForTesting() ─────────────────────────

  separator('Scene 6: Testing isolation — resetting the singleton between tests');

  console.log(`
  In unit tests, each test needs to start with a fresh singleton.
  AppConfigSingleton._resetForTesting() clears the static instance field,
  so the next call to getInstance() creates a brand-new object.

  This is safe because _resetForTesting() is clearly named and should
  only appear in test files (or test setup hooks like beforeEach).
  `);

  AppConfigSingleton._resetForTesting();
  const testStore = AppConfigSingleton.getInstance();
  await testStore.initialize({
    environment: 'test',
    features: { darkMode: false, betaFeatures: true, maintenanceMode: false },
  });
  console.log(`  test environment: ${testStore.get('environment')}`);
  console.log(`  betaFeatures:     ${testStore.get('features').betaFeatures}`);

  // ── Summary ──────────────────────────────────────────────────────────────────

  separator('Summary — Key Singleton properties demonstrated');

  console.log(`
  1. getInstance() always returns the same reference (reference identity).

  2. initialize() is idempotent — config loading runs exactly once even if
     called multiple times or concurrently from different modules.

  3. Constructor injection (IConfigStore) decouples services from the concrete
     Singleton class, enabling easy unit testing with mock implementations.

  4. _resetForTesting() provides test isolation — it is intentionally named
     to make its test-only contract obvious and discourage production use.

  5. Lazy initialization — the singleton is not created until the first call
     to getInstance(), avoiding unnecessary work at module import time.
  `);
}

main().catch(console.error);
