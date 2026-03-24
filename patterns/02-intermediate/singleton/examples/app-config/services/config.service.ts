/**
 * Application services that consume the AppConfigSingleton.
 *
 * Each service receives an IConfigStore via constructor injection — NOT by
 * calling AppConfigSingleton.getInstance() directly. This decouples services
 * from the concrete Singleton class and makes them trivially testable: pass a
 * mock IConfigStore in tests, pass the real singleton in production.
 *
 * The composition root (index.ts) is the only place that calls getInstance().
 */

import type { IConfigStore } from '../types/index.js';

/**
 * DatabaseService — manages database connectivity.
 *
 * Reads host, port, database name, and pool size from config.
 * Also checks the maintenanceMode feature flag before accepting connections.
 */
export class DatabaseService {
  constructor(private readonly config: IConfigStore) {}

  connect(): void {
    const db = this.config.get('database');
    console.log(`[DatabaseService] Connecting to ${db.host}:${db.port}/${db.name}`);
    console.log(`[DatabaseService] Connection pool size: ${db.poolSize}`);
  }

  isMaintenanceMode(): boolean {
    return this.config.get('features').maintenanceMode;
  }

  status(): string {
    if (this.isMaintenanceMode()) {
      return 'MAINTENANCE — connections refused';
    }
    const db = this.config.get('database');
    return `READY — ${db.host}:${db.port}/${db.name} (pool: ${db.poolSize})`;
  }
}

/**
 * AuthService — handles authentication configuration.
 *
 * Reads the API base URL, environment, and betaFeatures flag.
 * Used to conditionally enable beta authentication flows.
 */
export class AuthService {
  constructor(private readonly config: IConfigStore) {}

  getApiBase(): string {
    return this.config.get('apiBaseUrl');
  }

  isBetaEnabled(): boolean {
    return this.config.get('features').betaFeatures;
  }

  logEnvironment(): void {
    console.log(`[AuthService] Environment: ${this.config.get('environment')}`);
    console.log(`[AuthService] API base:    ${this.getApiBase()}`);
    console.log(`[AuthService] Beta mode:   ${this.isBetaEnabled()}`);
  }
}

/**
 * LoggingService — configures log verbosity from the config store.
 *
 * Demonstrates that any number of services can share the same config snapshot
 * without re-loading configuration or risking inconsistent values.
 */
export class LoggingService {
  constructor(private readonly config: IConfigStore) {}

  getLogLevel(): string {
    return this.config.get('logLevel');
  }

  log(message: string): void {
    const level = this.getLogLevel();
    console.log(`[LoggingService] [${level.toUpperCase()}] ${message}`);
  }
}
