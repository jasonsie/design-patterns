// Concrete Decorator: serializes the log entry as a JSON string to stdout
// Used in production/cloud environments where log aggregators expect JSON.

import { LogLevel, type Logger, type LogEntry } from '../types/index.js';

/**
 * JsonFormatDecorator — ConcreteDecorator.
 *
 * Writes a structured JSON line to stdout for each log entry, then
 * delegates to the wrapped logger for any further processing (e.g., remote
 * shipping). This means the entry flows down the chain twice in a sense:
 * once as JSON output here, and once as a LogEntry to the wrapped logger.
 *
 * If you want ONLY JSON output (no downstream console text), wrap a no-op
 * logger: new JsonFormatDecorator(noopLogger).
 *
 * Output format (NDJSON / JSON Lines):
 *   {"level":"INFO","message":"...","timestamp":"2024-01-15T10:00:00.000Z"}
 *
 * Position in chain: typically near the top, after level filtering.
 * Do NOT combine with ColorDecorator upstream — ANSI codes will corrupt JSON.
 */
export class JsonFormatDecorator implements Logger {
  constructor(private readonly wrapped: Logger) {}

  log(entry: LogEntry): void {
    const line: Record<string, unknown> = {
      level:     LogLevel[entry.level],
      message:   entry.message,
      timestamp: entry.timestamp?.toISOString() ?? new Date().toISOString(),
    };

    if (entry.context !== undefined) {
      line['context'] = entry.context;
    }

    console.log(JSON.stringify(line));
    this.wrapped.log(entry); // continue chain (e.g., RemoteShipDecorator)
  }
}
