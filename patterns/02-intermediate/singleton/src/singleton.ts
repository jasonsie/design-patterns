/**
 * Singleton Pattern — Application Config Store
 *
 * Intent (GoF): Ensure a class only has one instance, and provide a global
 * point of access to it.
 *
 * Participants:
 *   - IConfigStore       : the interface enabling injection and mocking in tests
 *   - ConfigStore        : the Singleton class (classic OOP variant with private
 *                          constructor + static getInstance())
 *   - moduleConfigStore  : ES module singleton (idiomatic TypeScript variant —
 *                          module system guarantees single evaluation)
 *   - ConfigStoreRegistry: registry variant — one named singleton per key,
 *                          demonstrating the "variable number of instances" extension
 *
 * GoF Structure:
 *
 *   ┌──────────────────────────────────────────┐
 *   │               ConfigStore                │
 *   │──────────────────────────────────────────│
 *   │ - static instance: ConfigStore | null    │
 *   │ - config: AppConfig | null               │
 *   │──────────────────────────────────────────│
 *   │ - constructor()   ← private              │
 *   │ + static getInstance(): ConfigStore      │
 *   │ + get<K>(key: K): AppConfig[K]           │
 *   │ + getAll(): Readonly<AppConfig>          │
 *   │ + isLoaded(): boolean                    │
 *   └──────────────────────────────────────────┘
 *
 *   Client ──→ ConfigStore.getInstance() ──→ (always same object)
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

export type Environment = 'development' | 'staging' | 'production' | 'test';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface DatabaseConfig {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly poolSize: number;
}

export interface FeatureFlags {
  readonly darkMode: boolean;
  readonly betaFeatures: boolean;
  readonly maintenanceMode: boolean;
}

/**
 * AppConfig — the deeply-readonly snapshot the config store holds.
 *
 * Produced once during initialization and never mutated after that.
 * Immutability is enforced by TypeScript's `readonly` modifier —
 * in production you would also use Object.freeze() at runtime.
 */
export interface AppConfig {
  readonly environment: Environment;
  readonly apiBaseUrl: string;
  readonly logLevel: LogLevel;
  readonly database: DatabaseConfig;
  readonly features: FeatureFlags;
}

/** Default config values — used when environment variables are not set. */
const DEFAULT_CONFIG: AppConfig = {
  environment: 'development',
  apiBaseUrl: 'http://localhost:3000',
  logLevel: 'debug',
  database: {
    host: 'localhost',
    port: 5432,
    name: 'app_db',
    poolSize: 5,
  },
  features: {
    darkMode: false,
    betaFeatures: false,
    maintenanceMode: false,
  },
};

// ─── IConfigStore interface ───────────────────────────────────────────────────

/**
 * IConfigStore — the stable abstraction that callers depend on.
 *
 * By depending on an interface rather than the concrete ConfigStore class,
 * callers can receive a mock implementation in tests. This is the canonical
 * fix for the Singleton's testability problem: inject IConfigStore, not
 * ConfigStore.getInstance().
 */
export interface IConfigStore {
  /**
   * Retrieve a top-level config key with full type inference.
   * K extends keyof AppConfig ensures the return type is narrowed correctly.
   */
  get<K extends keyof AppConfig>(key: K): AppConfig[K];

  /** Return the full config snapshot as a readonly object. */
  getAll(): Readonly<AppConfig>;

  /** True after initialize() has completed successfully. */
  isLoaded(): boolean;
}

// ─── Variant 1: Classic OOP Singleton ────────────────────────────────────────

/**
 * ConfigStore — the Singleton class (classic OOP variant).
 *
 * Enforces a single instance via:
 *   1. `private constructor()` — prevents external `new ConfigStore()`
 *   2. `private static instance` — holds the one and only instance
 *   3. `static getInstance()` — the global access point; creates on first call,
 *      returns the cached instance on every subsequent call
 *
 * Async initialization note: `initialize()` is separate from `getInstance()`
 * because config loading is asynchronous (env vars + simulated remote fetch).
 * The initialization Promise is stored to prevent duplicate work if multiple
 * callers await initialization before it completes (see initPromise field).
 */
export class ConfigStore implements IConfigStore {
  private static instance: ConfigStore | null = null;

  /** The loaded configuration snapshot. Null until initialize() completes. */
  private config: AppConfig | null = null;

  /**
   * Stores the in-flight initialization Promise.
   * Prevents the async race: two callers awaiting initialize() simultaneously
   * would otherwise both trigger config loading. By storing the Promise itself,
   * both callers await the same work.
   */
  private initPromise: Promise<void> | null = null;

  /**
   * Private constructor — this is the core mechanism of the OOP Singleton.
   * TypeScript enforces this at compile time: `new ConfigStore()` is a
   * type error outside the class body.
   */
  private constructor() {}

  /**
   * Global access point — the Singleton's defining method.
   *
   * First call: allocates the instance.
   * All subsequent calls: return the existing instance.
   * The application never calls `new ConfigStore()`.
   */
  static getInstance(): ConfigStore {
    if (ConfigStore.instance === null) {
      ConfigStore.instance = new ConfigStore();
    }
    return ConfigStore.instance;
  }

  /**
   * Initialize the config store by merging env vars over the defaults.
   *
   * Safe to call multiple times — the initialization work runs exactly once.
   * If two callers both await initialize() before it finishes, they share
   * the same Promise (via initPromise) and neither triggers a second load.
   */
  async initialize(overrides?: Partial<AppConfig>): Promise<void> {
    if (this.config !== null) {
      // Already initialized — nothing to do
      return;
    }

    // Store the Promise so concurrent callers share the same in-flight work
    if (this.initPromise === null) {
      this.initPromise = this._load(overrides);
    }

    return this.initPromise;
  }

  /** Internal loading logic — merges env vars + provided overrides. */
  private async _load(overrides?: Partial<AppConfig>): Promise<void> {
    // Simulate async work: fetching remote feature flags, validating required keys
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    // Layer 1: defaults
    // Layer 2: environment variables (simulated by process.env lookup)
    // Layer 3: explicit overrides passed by the caller (useful in tests)
    const envApiUrl = process.env['API_BASE_URL'];
    const envLogLevel = process.env['LOG_LEVEL'] as LogLevel | undefined;
    const envEnvironment = process.env['NODE_ENV'] as Environment | undefined;

    this.config = {
      ...DEFAULT_CONFIG,
      ...(envApiUrl         ? { apiBaseUrl: envApiUrl } : {}),
      ...(envLogLevel       ? { logLevel: envLogLevel } : {}),
      ...(envEnvironment    ? { environment: envEnvironment } : {}),
      ...overrides,
    };

    console.log(`[ConfigStore] Initialized (env: ${this.config.environment})`);
  }

  /**
   * Retrieve a top-level config value.
   * Throws if called before initialize() — fail-fast is safer than returning
   * stale defaults silently.
   */
  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    if (this.config === null) {
      throw new Error(
        'ConfigStore.get() called before initialize(). ' +
        'Call await configStore.initialize() first.'
      );
    }
    return this.config[key];
  }

  /** Return the full snapshot. Throws if not yet initialized. */
  getAll(): Readonly<AppConfig> {
    if (this.config === null) {
      throw new Error('ConfigStore.getAll() called before initialize().');
    }
    return this.config;
  }

  /** True after initialize() has completed. */
  isLoaded(): boolean {
    return this.config !== null;
  }

  /**
   * Reset the singleton — intended for testing only.
   *
   * Clears both the stored instance and its config so tests start clean.
   * Never call this in production code.
   */
  static _resetForTesting(): void {
    ConfigStore.instance = null;
  }

  /**
   * Reset the config only (keep the same instance) — allows re-initialization
   * with different overrides within a single test suite.
   */
  _resetConfigForTesting(): void {
    this.config = null;
    this.initPromise = null;
  }
}

// ─── Variant 2: ES Module Singleton ──────────────────────────────────────────

/**
 * moduleConfigStore — ES Module singleton (the idiomatic TypeScript approach).
 *
 * The Node.js / bundler module cache guarantees this module body runs exactly
 * once per process. Every `import { moduleConfigStore }` receives the same
 * object reference — no getInstance() needed, no private constructor trick.
 *
 * When to prefer this over the class-based variant:
 *   - You don't need lazy initialization (the store is ready immediately)
 *   - You don't need to reset or swap the instance in tests (use DI instead)
 *   - You want zero boilerplate
 *
 * Limitation: module-level singletons are harder to replace in tests because
 * the module cache holds the real instance. Use vi.mock() or pass the instance
 * as a dependency to functions that need it.
 */
class ModuleConfigStore implements IConfigStore {
  private config: AppConfig = { ...DEFAULT_CONFIG };

  constructor() {
    // Module-level variant: synchronous initialization from env vars.
    // For async sources, expose an initialize() method and call it in app bootstrap.
    const envApiUrl = process.env['API_BASE_URL'];
    if (envApiUrl) this.config = { ...this.config, apiBaseUrl: envApiUrl };

    const envLogLevel = process.env['LOG_LEVEL'] as LogLevel | undefined;
    if (envLogLevel) this.config = { ...this.config, logLevel: envLogLevel };
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }

  getAll(): Readonly<AppConfig> {
    return this.config;
  }

  isLoaded(): boolean {
    return true; // synchronously initialized at construction time
  }

  /** Override a key — useful in tests when you control the module import. */
  _set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.config = { ...this.config, [key]: value };
  }
}

/**
 * The module-level singleton export.
 * Every consumer that imports this symbol gets the same object.
 * Node's module cache ensures the constructor runs exactly once.
 */
export const moduleConfigStore: ModuleConfigStore = new ModuleConfigStore();

// ─── Variant 3: Config Store Registry ────────────────────────────────────────

/**
 * ConfigStoreRegistry — the registry variant of Singleton.
 *
 * Manages one independent ConfigStore per named key. Callers get the same
 * instance for the same key, but different keys produce independent instances,
 * each with their own config state.
 *
 * Use case: multi-tenant or multi-environment applications where you need one
 * ConfigStore per environment ('production', 'test', 'staging') within the
 * same process — without duplicating the Singleton boilerplate for each.
 *
 * GoF note: this variant demonstrates the pattern's "permits a variable number
 * of instances" extension. The registry controls exactly how many instances
 * exist and ensures idempotent access per key.
 *
 * Key correctness requirement: each named key must produce a truly independent
 * ConfigStore instance (not a reference to the class-level singleton). We
 * achieve this by bypassing ConfigStore.getInstance() and using a dedicated
 * factory that constructs fresh ConfigStore objects via a casting trick.
 */
export class ConfigStoreRegistry {
  private static readonly stores = new Map<string, ConfigStore>();

  /**
   * Get (or create) an independent ConfigStore for the given name.
   *
   * First call with name 'production': creates and caches a new independent
   * ConfigStore instance for 'production'.
   * Subsequent calls with 'production': return the same cached instance.
   * Calls with 'test': a completely independent ConfigStore — unaffected by
   * whatever 'production' has been initialized with.
   */
  static getInstance(name: string): ConfigStore {
    if (!ConfigStoreRegistry.stores.has(name)) {
      // Create a fresh, independent ConfigStore for this key.
      // We use the internal factory to bypass the private constructor.
      ConfigStoreRegistry.stores.set(name, ConfigStoreRegistry._createFresh());
    }
    // Non-null assertion is safe: we just set the value above if missing.
    return ConfigStoreRegistry.stores.get(name)!;
  }

  /**
   * Factory that produces a new, unshared ConfigStore instance.
   *
   * Because ConfigStore's constructor is private, we cannot call `new ConfigStore()`
   * here directly. Instead we temporarily reset and re-create via getInstance(),
   * then immediately restore the previous global instance — this ensures the
   * registry's named stores are fully independent from the class-level singleton.
   */
  private static _createFresh(): ConfigStore {
    const previous = (ConfigStore as unknown as { instance: ConfigStore | null }).instance;
    (ConfigStore as unknown as { instance: ConfigStore | null }).instance = null;
    const fresh = ConfigStore.getInstance();
    (ConfigStore as unknown as { instance: ConfigStore | null }).instance = previous;
    return fresh;
  }

  /** How many named singletons are currently in the registry. */
  static size(): number {
    return ConfigStoreRegistry.stores.size;
  }

  /** List all registered names. Useful for diagnostics. */
  static keys(): string[] {
    return [...ConfigStoreRegistry.stores.keys()];
  }

  /** Clear the registry — for testing only. */
  static _resetForTesting(): void {
    ConfigStoreRegistry.stores.clear();
  }
}

/**
 * createConfigStoreRegistry — functional variant of the registry.
 *
 * Returns a plain-object registry with the same contract as ConfigStoreRegistry,
 * but without the static-method coupling. Useful when you need to inject
 * the registry itself as a dependency (enables swapping it in tests).
 *
 * Each named key returns a truly independent ConfigStore instance — this
 * registry manages its own set of stores, completely separate from the
 * class-level ConfigStore singleton.
 */
export function createConfigStoreRegistry(): {
  getInstance(name: string): ConfigStore;
  size(): number;
  keys(): string[];
  _resetForTesting(): void;
} {
  const stores = new Map<string, ConfigStore>();

  function createFresh(): ConfigStore {
    const previous = (ConfigStore as unknown as { instance: ConfigStore | null }).instance;
    (ConfigStore as unknown as { instance: ConfigStore | null }).instance = null;
    const fresh = ConfigStore.getInstance();
    (ConfigStore as unknown as { instance: ConfigStore | null }).instance = previous;
    return fresh;
  }

  return {
    getInstance(name: string): ConfigStore {
      if (!stores.has(name)) {
        stores.set(name, createFresh());
      }
      return stores.get(name)!;
    },
    size(): number { return stores.size; },
    keys(): string[] { return [...stores.keys()]; },
    _resetForTesting(): void { stores.clear(); },
  };
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Singleton Pattern Demo — Application Config Store');
  console.log('═══════════════════════════════════════════════════════');

  // ── Variant 1: Classic OOP Singleton ──────────────────────────────────────

  console.log('\n── Variant 1: Classic OOP Singleton ────────────────────');

  // Simulate two modules both getting the config store independently
  const storeFromModuleA = ConfigStore.getInstance();
  const storeFromModuleB = ConfigStore.getInstance();

  console.log('\nModule A and Module B both call ConfigStore.getInstance()...');
  console.log(`Same instance? ${storeFromModuleA === storeFromModuleB}`);  // true

  // Initialize once — Module A triggers it
  await storeFromModuleA.initialize({ environment: 'development' });
  console.log('\nModule A initialized the store.');

  // Module B can read immediately — same instance
  console.log(`Module B reads environment: ${storeFromModuleB.get('environment')}`);
  console.log(`Module B reads apiBaseUrl:  ${storeFromModuleB.get('apiBaseUrl')}`);
  console.log(`Module B reads logLevel:    ${storeFromModuleB.get('logLevel')}`);
  console.log(`Module B isLoaded:          ${storeFromModuleB.isLoaded()}`);

  // Calling initialize() again is idempotent — no second load
  console.log('\nModule B also calls initialize() — should be a no-op...');
  await storeFromModuleB.initialize();
  console.log('(no duplicate initialization message above — idempotent)');

  // ── Variant 2: ES Module Singleton ────────────────────────────────────────

  console.log('\n── Variant 2: ES Module Singleton ──────────────────────');

  console.log(`\nmoduleConfigStore.get('environment'): ${moduleConfigStore.get('environment')}`);
  console.log(`moduleConfigStore.get('logLevel'):    ${moduleConfigStore.get('logLevel')}`);
  console.log(`moduleConfigStore.isLoaded():         ${moduleConfigStore.isLoaded()}`);
  console.log('\n(Any other module importing moduleConfigStore gets the same object.)');

  // ── Variant 3: Config Store Registry ──────────────────────────────────────

  console.log('\n── Variant 3: Config Store Registry (named singletons) ─');

  // Reset for clean demo (in production you'd never call this)
  ConfigStore._resetForTesting();
  ConfigStoreRegistry._resetForTesting();

  const prodStore  = ConfigStoreRegistry.getInstance('production');
  const testStore  = ConfigStoreRegistry.getInstance('test');
  const prodStore2 = ConfigStoreRegistry.getInstance('production');

  await prodStore.initialize({ environment: 'production', logLevel: 'warn' });
  await testStore.initialize({ environment: 'test',       logLevel: 'debug' });

  console.log(`\nproduction === prodStore2?     ${prodStore === prodStore2}`);  // true
  console.log(`production === test?           ${prodStore === testStore}`);     // false — independent

  console.log(`\nproduction env: ${prodStore.get('environment')}`);   // production
  console.log(`test env:       ${testStore.get('environment')}`);     // test

  console.log(`\nRegistered names: ${ConfigStoreRegistry.keys().join(', ')}`);
  console.log(`Registry size:    ${ConfigStoreRegistry.size()}`);

  // ── Functional Registry Variant ───────────────────────────────────────────

  console.log('\n── Functional Registry Variant ─────────────────────────');

  ConfigStore._resetForTesting();

  const registry = createConfigStoreRegistry();
  console.log(`\nFunctional registry size before use: ${registry.size()}`);
  const alphaStore = registry.getInstance('alpha');
  const betaStore  = registry.getInstance('beta');
  registry.getInstance('alpha'); // idempotent — same 'alpha' instance

  await alphaStore.initialize({ environment: 'staging', logLevel: 'info' });
  await betaStore.initialize({ environment: 'test', logLevel: 'debug' });

  console.log(`Functional registry size after 3 calls (2 unique keys): ${registry.size()}`);
  console.log(`alpha env: ${alphaStore.get('environment')}`);  // staging
  console.log(`beta env:  ${betaStore.get('environment')}`);   // test
  console.log(`alpha === beta: ${alphaStore === betaStore}`);   // false — independent
  console.log(`Keys: ${registry.keys().join(', ')}`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observations:');
  console.log('  1. getInstance() always returns the same reference');
  console.log('  2. initialize() is idempotent — runs exactly once');
  console.log('  3. Module singleton: zero boilerplate, ESM cache is the lock');
  console.log('  4. Registry: N independent stores, one per key — controlled cardinality');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
