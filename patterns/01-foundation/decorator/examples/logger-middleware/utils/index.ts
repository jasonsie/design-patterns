/**
 * utils/index.ts
 *
 * Pure helper functions for the logger-middleware example.
 * No pattern classes here — only stateless utilities.
 */

import { LogLevel } from '../types';
import type { Logger, LogEntry, LoggerConfig } from '../types';
import {
  TimestampDecorator,
  LogLevelFilterDecorator,
  JsonFormatDecorator,
  ColorDecorator,
} from '../decorators';

// ─── Formatting helpers ───────────────────────────────────────────────────────

/**
 * formatLogLevel — converts a LogLevel enum value to a padded string label.
 * Used when building custom log line formats.
 */
export function formatLogLevel(level: LogLevel): string {
  return LogLevel[level].padEnd(5);
}

/**
 * colorize — wraps text in an ANSI color code for terminal output.
 * Use for custom formatting outside of ColorDecorator.
 */
export function colorize(text: string, ansiCode: string): string {
  return `${ansiCode}${text}\x1b[0m`;
}

/**
 * separator — prints a labeled section divider to stdout.
 */
export function separator(label: string): void {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  ${label}`);
  console.log('─'.repeat(60));
}

// ─── Logger factory ───────────────────────────────────────────────────────────

/**
 * buildLogger — assembles a decorator chain from a LoggerConfig object.
 *
 * This demonstrates one of the key benefits of the Decorator pattern:
 * configuration-driven composition. Instead of hardcoding a chain in
 * application code, you can read from a config file, env vars, or a
 * feature flag service to determine which decorators to apply.
 *
 * The assembly order matters:
 *   outermost (runs first) → innermost (runs last) → base logger
 *
 * We apply level filter first so filtered entries never trigger
 * expensive downstream work (JSON serialization, network calls).
 */
export function buildLogger(base: Logger, config: LoggerConfig): Logger {
  let logger: Logger = base;

  // Build from inside out: timestamp → json/color → level filter
  if (config.enableTimestamp) {
    logger = new TimestampDecorator(logger);
  }

  if (config.enableJson) {
    logger = new JsonFormatDecorator(logger);
  } else if (config.enableColor) {
    logger = new ColorDecorator(logger);
  }

  // Level filter is outermost — gates everything below it
  logger = new LogLevelFilterDecorator(logger, config.minLevel);

  return logger;
}

/**
 * makeEntry — convenience factory for creating LogEntry objects inline.
 * Reduces boilerplate in demo code.
 */
export function makeEntry(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>,
): LogEntry {
  return { level, message, ...(context != null ? { context } : {}) };
}
