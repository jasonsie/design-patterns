import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  ConfigStore,
  ServiceRegistry,
  moduleConfigStore,
  createServiceRegistry,
  type IConfigStore,
  type AppConfig,
  type Environment,
  type LogLevel,
} from './singleton.js';

// ─── Test helpers ─────────────────────────────────────────────────────────────

/** Reset the class-level singleton between tests for full isolation. */
function resetSingleton(): void {
  ConfigStore._resetForTesting();
  ServiceRegistry._resetForTesting();
}

const testOverrides: Partial<AppConfig> = {
  environment: 'test',
  logLevel: 'debug',
  apiBaseUrl: 'http://test.local',
};

// ─── Test 1: Core Singleton Property — Single Instance ───────────────────────

describe('Singleton: core property — getInstance() always returns the same reference', () => {
  beforeEach(() => resetSingleton());
  afterEach(() => resetSingleton());

  it('two calls to getInstance() return the same object reference', () => {
    const a = ConfigStore.getInstance();
    const b = ConfigStore.getInstance();
    expect(a).toBe(b);  // strict reference equality — same object in memory
  });

  it('ten calls to getInstance() all return the same instance', () => {
    const instances = Array.from({ length: 10 }, () => ConfigStore.getInstance());
    const first = instances[0];
    for (const inst of instances) {
      expect(inst).toBe(first);
    }
  });

  it('instance after _resetForTesting() is a new object, but still singleton post-reset', () => {
    const before = ConfigStore.getInstance();
    ConfigStore._resetForTesting();
    const after = ConfigStore.getInstance();

    // After reset, a brand-new instance is created
    expect(before).not.toBe(after);

    // But the new instance is still a singleton — subsequent calls return it
    const afterAgain = ConfigStore.getInstance();
    expect(after).toBe(afterAgain);
  });

  it('instance satisfies the IConfigStore interface after initialization', async () => {
    const store = ConfigStore.getInstance();
    await store.initialize(testOverrides);

    // Type-check via interface reference — verifies IConfigStore contract
    const iface: IConfigStore = store;
    expect(typeof iface.get).toBe('function');
    expect(typeof iface.getAll).toBe('function');
    expect(typeof iface.isLoaded).toBe('function');
  });
});

// ─── Test 2: Initialization Behavior — Lazy, Idempotent, Async-safe ──────────

describe('Singleton: initialization — lazy, idempotent, and async-safe', () => {
  beforeEach(() => resetSingleton());
  afterEach(() => resetSingleton());

  it('isLoaded() returns false before initialize() is called', () => {
    const store = ConfigStore.getInstance();
    expect(store.isLoaded()).toBe(false);
  });

  it('isLoaded() returns true after initialize() completes', async () => {
    const store = ConfigStore.getInstance();
    await store.initialize(testOverrides);
    expect(store.isLoaded()).toBe(true);
  });

  it('get() throws before initialize() — fail-fast, not silent defaults', () => {
    const store = ConfigStore.getInstance();
    expect(() => store.get('environment')).toThrowError(/initialize/);
  });

  it('get() returns config values after initialize()', async () => {
    const store = ConfigStore.getInstance();
    await store.initialize(testOverrides);

    expect(store.get('environment')).toBe('test');
    expect(store.get('logLevel')).toBe('debug');
    expect(store.get('apiBaseUrl')).toBe('http://test.local');
  });

  it('initialize() is idempotent — second call does not re-initialize', async () => {
    const store = ConfigStore.getInstance();

    // First initialization with specific overrides
    await store.initialize({ environment: 'production', logLevel: 'error' });
    expect(store.get('environment')).toBe('production');

    // Second initialization with different overrides — must be a no-op
    await store.initialize({ environment: 'test', logLevel: 'debug' });
    // Values must remain from the FIRST initialization
    expect(store.get('environment')).toBe('production');
    expect(store.get('logLevel')).toBe('error');
  });

  it('concurrent awaits on initialize() do not cause duplicate initialization', async () => {
    const store = ConfigStore.getInstance();

    // Simulate two modules both awaiting initialize() before it resolves
    const initCount = { value: 0 };
    const originalLoad = (store as unknown as { _load: () => Promise<void> })._load.bind(store);
    vi.spyOn(store as unknown as { _load: () => Promise<void> }, '_load').mockImplementation(async (...args) => {
      initCount.value++;
      return originalLoad(...(args as []));
    });

    await Promise.all([
      store.initialize(testOverrides),
      store.initialize(testOverrides),
      store.initialize(testOverrides),
    ]);

    // _load should have been called at most once despite 3 concurrent callers
    expect(initCount.value).toBeLessThanOrEqual(1);
    expect(store.isLoaded()).toBe(true);
  });

  it('getAll() returns a readonly snapshot of all config after initialize()', async () => {
    const store = ConfigStore.getInstance();
    await store.initialize(testOverrides);

    const all = store.getAll();
    expect(all.environment).toBe('test');
    expect(all.database).toBeDefined();
    expect(all.features).toBeDefined();
    expect(typeof all.apiBaseUrl).toBe('string');
  });

  it('database defaults are present even without explicit overrides', async () => {
    const store = ConfigStore.getInstance();
    await store.initialize();  // no overrides — use defaults

    const db = store.get('database');
    expect(db.host).toBe('localhost');
    expect(db.port).toBe(5432);
    expect(db.poolSize).toBeGreaterThan(0);
  });
});

// ─── Test 3: Shared State — Multiple References See the Same Data ─────────────

describe('Singleton: shared state — all references observe the same config', () => {
  beforeEach(() => resetSingleton());
  afterEach(() => resetSingleton());

  it('two references initialized via the first both see the same values', async () => {
    const ref1 = ConfigStore.getInstance();
    await ref1.initialize({ environment: 'staging', logLevel: 'info' });

    const ref2 = ConfigStore.getInstance();  // same instance, already initialized

    expect(ref2.isLoaded()).toBe(true);
    expect(ref2.get('environment')).toBe('staging');
    expect(ref2.get('logLevel')).toBe('info');
  });

  it('config read by module A is identical to config read by module B', async () => {
    // Simulate two independent modules both getting the singleton
    const moduleA = ConfigStore.getInstance();
    const moduleB = ConfigStore.getInstance();

    await moduleA.initialize(testOverrides);

    // Both references expose the same snapshot
    expect(moduleA.getAll()).toBe(moduleB.getAll());   // same object reference
    expect(moduleA.get('features')).toBe(moduleB.get('features'));
  });

  it('isLoaded() on a second reference is true after first reference initializes', async () => {
    const first = ConfigStore.getInstance();
    expect(first.isLoaded()).toBe(false);

    await first.initialize(testOverrides);

    const second = ConfigStore.getInstance();
    expect(second.isLoaded()).toBe(true);  // reflects the already-initialized state
  });

  it('feature flags are accessible from any reference', async () => {
    const store = ConfigStore.getInstance();
    await store.initialize({
      features: {
        darkMode: true,
        betaFeatures: false,
        maintenanceMode: false,
      },
    });

    const anotherRef = ConfigStore.getInstance();
    expect(anotherRef.get('features').darkMode).toBe(true);
    expect(anotherRef.get('features').betaFeatures).toBe(false);
  });
});

// ─── Test 4: Service Registry — Named Singletons ─────────────────────────────

describe('Singleton: Service Registry — one instance per named key', () => {
  beforeEach(() => {
    resetSingleton();
  });
  afterEach(() => {
    resetSingleton();
  });

  it('same key returns the same instance', () => {
    // Because ConfigStore.getInstance() is called under the hood,
    // after reset both calls return the same class-level singleton
    const a = ServiceRegistry.getInstance('production');
    const b = ServiceRegistry.getInstance('production');
    expect(a).toBe(b);
  });

  it('size() reflects the number of registered names', () => {
    expect(ServiceRegistry.size()).toBe(0);
    ServiceRegistry.getInstance('alpha');
    expect(ServiceRegistry.size()).toBe(1);
    ServiceRegistry.getInstance('beta');
    expect(ServiceRegistry.size()).toBe(2);
    ServiceRegistry.getInstance('alpha');  // idempotent — not added again
    expect(ServiceRegistry.size()).toBe(2);
  });

  it('keys() lists all registered names', () => {
    ServiceRegistry.getInstance('x');
    ServiceRegistry.getInstance('y');
    ServiceRegistry.getInstance('z');
    expect(ServiceRegistry.keys()).toContain('x');
    expect(ServiceRegistry.keys()).toContain('y');
    expect(ServiceRegistry.keys()).toContain('z');
    expect(ServiceRegistry.keys()).toHaveLength(3);
  });

  it('_resetForTesting() clears all entries', () => {
    ServiceRegistry.getInstance('a');
    ServiceRegistry.getInstance('b');
    expect(ServiceRegistry.size()).toBe(2);

    ServiceRegistry._resetForTesting();
    expect(ServiceRegistry.size()).toBe(0);
    expect(ServiceRegistry.keys()).toHaveLength(0);
  });
});

// ─── Test 5: Functional Variants — Module Store and createServiceRegistry() ───

describe('Singleton: functional variants — module-level and registry factory', () => {
  it('moduleConfigStore is already loaded at import time', () => {
    // The module-level singleton is initialized synchronously at module load
    expect(moduleConfigStore.isLoaded()).toBe(true);
  });

  it('moduleConfigStore provides default values without async initialization', () => {
    expect(moduleConfigStore.get('environment')).toBe('development');
    expect(moduleConfigStore.get('database').host).toBe('localhost');
    expect(typeof moduleConfigStore.get('logLevel')).toBe('string');
  });

  it('moduleConfigStore satisfies the IConfigStore interface', () => {
    const iface: IConfigStore = moduleConfigStore;
    expect(typeof iface.get).toBe('function');
    expect(typeof iface.getAll).toBe('function');
    expect(typeof iface.isLoaded).toBe('function');
    const all = iface.getAll();
    expect(all).toBeDefined();
    expect(typeof all.environment).toBe('string');
  });

  it('createServiceRegistry() returns an injectable registry object', () => {
    const registry = createServiceRegistry();
    expect(typeof registry.getInstance).toBe('function');
    expect(typeof registry.size).toBe('function');
    expect(typeof registry.keys).toBe('function');
    expect(registry.size()).toBe(0);
  });

  it('functional registry getInstance() is idempotent per key', () => {
    const registry = createServiceRegistry();
    const a = registry.getInstance('alpha');
    const b = registry.getInstance('alpha');
    expect(a).toBe(b);
    expect(registry.size()).toBe(1);
  });

  it('functional registry tracks distinct keys independently', () => {
    const registry = createServiceRegistry();
    registry.getInstance('first');
    registry.getInstance('second');
    registry.getInstance('third');
    registry.getInstance('first');  // not a new entry

    expect(registry.size()).toBe(3);
    expect(registry.keys()).toEqual(expect.arrayContaining(['first', 'second', 'third']));
  });

  it('functional registry _resetForTesting() clears all entries', () => {
    const registry = createServiceRegistry();
    registry.getInstance('x');
    registry.getInstance('y');
    expect(registry.size()).toBe(2);

    registry._resetForTesting();
    expect(registry.size()).toBe(0);
  });
});
