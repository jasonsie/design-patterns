/**
 * types/index.ts
 *
 * All domain interfaces, types, and enums for the logger-middleware example.
 * Zero implementation logic — only contracts.
 */

// ─── LogLevel ─────────────────────────────────────────────────────────────────

/**
 * LogLevel — ordered severity levels.
 * The numeric values allow comparison: entry.level >= minLevel.
 */
export enum LogLevel {
  DEBUG = 0,
  INFO  = 1,
  WARN  = 2,
  ERROR = 3,
}

// ─── LogEntry ─────────────────────────────────────────────────────────────────

/**
 * LogEntry — the value object that flows through the decorator chain.
 *
 * It is intentionally readonly/immutable. Each decorator creates a new
 * spread copy rather than mutating in place:
 *   { ...entry, timestamp: new Date() }
 *
 * This prevents decorators from affecting each other's view of the entry.
 */
export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly timestamp?: Date;
  /** Arbitrary structured metadata — injected by context decorators */
  readonly context?: Record<string, unknown>;
}

// ─── Logger ───────────────────────────────────────────────────────────────────

/**
 * Logger — the Component interface.
 *
 * This is the stable contract every logger and every decorator implements.
 * Keeping it to a single method (log) minimizes the burden on decorators.
 *
 * If this interface grows (e.g., adds flush(), close()), every decorator
 * must implement those methods too — that's the cost of a richer interface.
 */
export interface Logger {
  log(entry: LogEntry): void;
}

// ─── LoggerConfig ─────────────────────────────────────────────────────────────

/**
 * LoggerConfig — runtime configuration for composing a logger stack.
 * Used by logger factory utilities to assemble decorator chains from config.
 */
export interface LoggerConfig {
  readonly minLevel: LogLevel;
  readonly enableTimestamp: boolean;
  readonly enableColor: boolean;
  readonly enableJson: boolean;
  readonly remoteEndpoint?: string;
}
