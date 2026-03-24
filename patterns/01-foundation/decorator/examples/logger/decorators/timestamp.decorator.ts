// Concrete Decorator: adds an ISO timestamp to every log entry
// The entry is immutable — we spread and add rather than mutate.

import type { Logger, LogEntry } from '../types/index.js';

/**
 * TimestampDecorator — ConcreteDecorator.
 *
 * Enriches each LogEntry with the current date/time before passing it down
 * the chain. If the entry already has a timestamp (set by an upstream
 * decorator or the caller), it is preserved unchanged.
 *
 * Position in chain: typically the innermost decorator, just above the
 * ConsoleLogger, so that all outer decorators can reference the timestamp.
 */
export class TimestampDecorator implements Logger {
  constructor(private readonly wrapped: Logger) {}

  log(entry: LogEntry): void {
    this.wrapped.log({
      ...entry,
      timestamp: entry.timestamp ?? new Date(),
    });
  }
}
