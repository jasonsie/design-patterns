// ConcreteComponent: the base logger that performs actual console output
// This is the "real" object that all decorators ultimately wrap.

import { LogLevel, type Logger, type LogEntry } from '../types/index.js';

/**
 * ConsoleLogger — the ConcreteComponent.
 *
 * This is the only class in the system that actually writes to stdout.
 * It knows nothing about decorators, timestamps, colors, or remote shipping.
 * Its single responsibility: format a LogEntry as a readable line and print it.
 *
 * All decorators eventually call down to this (or to a no-op logger in tests).
 * If you swap this for a FileLogger or SilentLogger, the entire decorator
 * chain above it still works unchanged — that's the power of the pattern.
 */
export class ConsoleLogger implements Logger {
  log(entry: LogEntry): void {
    const levelName = LogLevel[entry.level].padEnd(5); // "DEBUG", "INFO ", "WARN ", "ERROR"
    const ts = entry.timestamp ? `[${entry.timestamp.toISOString()}] ` : '';
    const ctx = entry.context
      ? ` | ctx=${JSON.stringify(entry.context)}`
      : '';

    console.log(`${ts}[${levelName}] ${entry.message}${ctx}`);
  }
}
