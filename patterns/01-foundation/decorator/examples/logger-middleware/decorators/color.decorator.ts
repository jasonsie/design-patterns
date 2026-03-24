// Concrete Decorator: wraps the log message in ANSI terminal color codes
// Pure presentation concern — does not affect level, timestamp, or context.

import { LogLevel, type Logger, type LogEntry } from '../types';

/** ANSI escape codes for terminal color output */
const ANSI = {
  reset:  '\x1b[0m',
  gray:   '\x1b[90m',  // DEBUG
  cyan:   '\x1b[36m',  // INFO
  yellow: '\x1b[33m',  // WARN
  red:    '\x1b[31m',  // ERROR
} as const;

/**
 * ColorDecorator — ConcreteDecorator.
 *
 * Applies ANSI color codes to the log message based on severity level.
 * Each level gets a distinct color so developers can visually scan output:
 *   DEBUG → gray   (low-signal, background noise)
 *   INFO  → cyan   (normal operational events)
 *   WARN  → yellow (attention required)
 *   ERROR → red    (action required)
 *
 * Position in chain: typically outermost (first to run), so color wraps
 * the message before it reaches the formatter and the base logger.
 */
export class ColorDecorator implements Logger {
  constructor(private readonly wrapped: Logger) {}

  log(entry: LogEntry): void {
    const color = this.colorForLevel(entry.level);
    this.wrapped.log({
      ...entry,
      message: `${color}${entry.message}${ANSI.reset}`,
    });
  }

  private colorForLevel(level: LogLevel): string {
    switch (level) {
      case LogLevel.DEBUG: return ANSI.gray;
      case LogLevel.INFO:  return ANSI.cyan;
      case LogLevel.WARN:  return ANSI.yellow;
      case LogLevel.ERROR: return ANSI.red;
    }
  }
}
