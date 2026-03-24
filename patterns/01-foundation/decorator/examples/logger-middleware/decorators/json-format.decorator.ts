// Concrete Decorator: serializes the log entry as a structured JSON string
// Useful for log aggregators (Datadog, ELK, CloudWatch) that ingest JSON.

import { LogLevel, type Logger, type LogEntry } from '../types';

/**
 * JsonFormatDecorator — ConcreteDecorator.
 *
 * Serializes each LogEntry as a JSON string and writes it directly to stdout
 * instead of using the base logger's plain-text format.
 *
 * It still calls wrapped.log() after emitting JSON, which allows further
 * decorators downstream (e.g., a remote-shipping decorator) to also process
 * the same entry. If you want JSON-only output without the base logger's
 * format appearing, place this at the bottom of the chain just above a
 * no-op sink.
 *
 * Output format:
 *   {"level":"INFO","message":"...","timestamp":"2024-...","context":{...}}
 */
export class JsonFormatDecorator implements Logger {
  constructor(private readonly wrapped: Logger) {}

  log(entry: LogEntry): void {
    const serialized = JSON.stringify({
      level: LogLevel[entry.level],
      message: entry.message,
      timestamp: (entry.timestamp ?? new Date()).toISOString(),
      ...(entry.context != null ? { context: entry.context } : {}),
    });
    console.log(serialized);
    this.wrapped.log(entry); // still delegate for further processing
  }
}
