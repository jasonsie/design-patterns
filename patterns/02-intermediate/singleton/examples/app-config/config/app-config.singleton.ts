/**
 * AppConfigSingleton — the Singleton class for application configuration.
 *
 * Enforces a single instance via:
 *   1. `private constructor()` — prevents external `new AppConfigSingleton()`
 *   2. `private static instance` — holds the one and only instance
 *   3. `static getInstance()` — creates on first call, returns cached instance after
 *
 * Async initialization note: `initialize()` is separate from `getInstance()`
 * because config loading is asynchronous. The initialization Promise is stored
 * to prevent duplicate work if multiple callers await initialization concurrently.
 */

import type { AppConfig, IConfigStore, LogLevel, Environment } from '../types/index.js';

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

export class AppConfigSingleton implements IConfigStore {
  private static instance: AppConfigSingleton | null = null;
  private config: AppConfig | null = null;
  private initPromise: Promise<void> | null = null;

  private constructor() {}

  /**
   * Global access point — creates on first call, returns cached instance after.
   * The application never calls `new AppConfigSingleton()`.
   */
  static getInstance(): AppConfigSingleton {
    if (AppConfigSingleton.instance === null) {
      AppConfigSingleton.instance = new AppConfigSingleton();
    }
    return AppConfigSingleton.instance;
  }

  /**
   * Initialize the config store by merging env vars over the defaults.
   * Safe to call multiple times — the initialization work runs exactly once.
   */
  async initialize(overrides?: Partial<AppConfig>): Promise<void> {
    if (this.config !== null) {
      return; // Already initialized — idempotent
    }

    if (this.initPromise === null) {
      this.initPromise = this._load(overrides);
    }

    return this.initPromise;
  }

  private async _load(overrides?: Partial<AppConfig>): Promise<void> {
    // Simulate async work: fetching remote feature flags, validating keys
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    const envApiUrl = process.env['API_BASE_URL'];
    const envLogLevel = process.env['LOG_LEVEL'] as LogLevel | undefined;
    const envEnvironment = process.env['NODE_ENV'] as Environment | undefined;

    this.config = {
      ...DEFAULT_CONFIG,
      ...(envApiUrl      ? { apiBaseUrl: envApiUrl }       : {}),
      ...(envLogLevel    ? { logLevel: envLogLevel }        : {}),
      ...(envEnvironment ? { environment: envEnvironment }  : {}),
      ...overrides,
    };

    console.log(`[AppConfigSingleton] Initialized (env: ${this.config.environment})`);
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    if (this.config === null) {
      throw new Error(
        'AppConfigSingleton.get() called before initialize(). ' +
        'Call await config.initialize() first.'
      );
    }
    return this.config[key];
  }

  getAll(): Readonly<AppConfig> {
    if (this.config === null) {
      throw new Error('AppConfigSingleton.getAll() called before initialize().');
    }
    return this.config;
  }

  isLoaded(): boolean {
    return this.config !== null;
  }

  /** Reset the singleton — for testing only. Never call in production. */
  static _resetForTesting(): void {
    AppConfigSingleton.instance = null;
  }

  /** Reset config only (keep same instance) — for re-initialization in tests. */
  _resetConfigForTesting(): void {
    this.config = null;
    this.initPromise = null;
  }
}
