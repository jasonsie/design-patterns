// Concrete Decorator: wraps the log message in ANSI terminal color codes
// Purely a presentation concern — does not affect level, timestamp, or context.

import { LogLevel, type Logger, type LogEntry } from '../types/index.js';

/** ANSI escape sequences for terminal colorization */
const ANSI_CODES = {
  reset:  '\x1b[0m',
  gray:   '\x1b[90m',  // DEBUG → muted gray
  cyan:   '\x1b[36m',  // INFO  → cyan
  yellow: '\x1b[33m',  // WARN  → yellow
  red:    '\x1b[31m',  // ERROR → red
} as const;

/**
 * ColorDecorator — ConcreteDecorator.
 *
 * Injects ANSI color codes around the message field based on the entry's
 * log level. All other fields (level, timestamp, context) are passed
 * through unchanged.
 *
 * This decorator is terminal-only — do NOT place it before JsonFormatDecorator
 * or RemoteShipDecorator in the chain, as ANSI codes will pollute JSON output
 * and remote payloads. In a production stack it belongs after level filtering
 * but only in a "dev" branch of the chain.
 *
 * Position in chain: outermost or near-outermost, after level filtering.
 */
export class ColorDecorator implements Logger {
  constructor(private readonly wrapped: Logger) {}

  log(entry: LogEntry): void {
    const color = this.resolveColor(entry.level);
    this.wrapped.log({
      ...entry,
      message: `${color}${entry.message}${ANSI_CODES.reset}`,
    });
  }

  private resolveColor(level: LogLevel): string {
    switch (level) {
      case LogLevel.DEBUG: return ANSI_CODES.gray;
      case LogLevel.INFO:  return ANSI_CODES.cyan;
      case LogLevel.WARN:  return ANSI_CODES.yellow;
      case LogLevel.ERROR: return ANSI_CODES.red;
    }
  }
}
