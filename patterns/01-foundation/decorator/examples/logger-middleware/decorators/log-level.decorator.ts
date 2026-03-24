// Concrete Decorator: filters entries below a configured minimum severity level
// This is a "gate" decorator — it may swallow the entry entirely.

import { LogLevel, type Logger, type LogEntry } from '../types';

/**
 * LogLevelFilterDecorator — ConcreteDecorator.
 *
 * Guards the rest of the chain: only entries at or above `minLevel` pass
 * through. Entries below the threshold are silently dropped — no further
 * decorator in the chain (including the base logger) is ever called.
 *
 * Example: new LogLevelFilterDecorator(base, LogLevel.WARN)
 *   → DEBUG entries: blocked
 *   → INFO  entries: blocked
 *   → WARN  entries: forwarded
 *   → ERROR entries: forwarded
 *
 * Position in chain: typically placed near the top (outermost) so that
 * filtered entries never trigger downstream work (timestamps, color, network).
 */
export class LogLevelFilterDecorator implements Logger {
  constructor(
    private readonly wrapped: Logger,
    private readonly minLevel: LogLevel,
  ) {}

  log(entry: LogEntry): void {
    if (entry.level >= this.minLevel) {
      this.wrapped.log(entry);
    }
    // entries below minLevel are dropped here — the chain stops
  }
}
