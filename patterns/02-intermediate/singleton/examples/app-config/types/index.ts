/**
 * Singleton Pattern — App Config Example
 * Types & Interfaces
 */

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
 */
export interface AppConfig {
  readonly environment: Environment;
  readonly apiBaseUrl: string;
  readonly logLevel: LogLevel;
  readonly database: DatabaseConfig;
  readonly features: FeatureFlags;
}

/**
 * IConfigStore — the stable abstraction that callers depend on.
 *
 * By depending on an interface rather than the concrete ConfigStore class,
 * callers can receive a mock implementation in tests. This is the canonical
 * fix for the Singleton's testability problem: inject IConfigStore, not
 * ConfigStore.getInstance().
 */
export interface IConfigStore {
  get<K extends keyof AppConfig>(key: K): AppConfig[K];
  getAll(): Readonly<AppConfig>;
  isLoaded(): boolean;
}
