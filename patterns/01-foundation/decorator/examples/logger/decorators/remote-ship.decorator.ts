// Concrete Decorator: forwards log entries to a remote HTTP endpoint (simulated)
// In production this would be a fire-and-forget fetch() to a log aggregator.

import { LogLevel, type Logger, type LogEntry } from '../types/index.js';

/**
 * RemoteShipDecorator — ConcreteDecorator.
 *
 * A "post-processing" decorator: it first delegates to the wrapped logger
 * (so local output happens first), then ships a JSON payload to a remote
 * endpoint. The remote call is fire-and-forget — failures are printed as
 * warnings rather than thrown.
 *
 * Real-world equivalents:
 *   - Shipping to Datadog, Logtail, or Axiom via their ingest APIs
 *   - Writing to a Kafka topic for log aggregation pipelines
 *   - Pushing to CloudWatch Logs via the AWS SDK
 *
 * The network call is simulated here (no actual HTTP) to keep the example
 * dependency-free and runnable without credentials.
 *
 * Position in chain: typically the innermost decorator (closest to the base
 * logger), so it runs after all formatting and filtering decisions are made.
 */
export class RemoteShipDecorator implements Logger {
  private shipCount = 0;

  constructor(
    private readonly wrapped: Logger,
    private readonly endpoint: string,
    /** Only ship entries at or above this level (independent of LogLevelDecorator) */
    private readonly minShipLevel: LogLevel = LogLevel.WARN,
  ) {}

  log(entry: LogEntry): void {
    this.wrapped.log(entry); // local output first

    // Only ship entries that meet the remote threshold
    if (entry.level >= this.minShipLevel) {
      this.ship(entry);
    }
  }

  private ship(entry: LogEntry): void {
    this.shipCount++;
    const payload = {
      level:     LogLevel[entry.level],
      message:   entry.message,
      timestamp: entry.timestamp?.toISOString() ?? new Date().toISOString(),
      ...(entry.context ? { context: entry.context } : {}),
    };

    // Simulated HTTP POST — in production: fetch(this.endpoint, { method: 'POST', body: JSON.stringify(payload) })
    console.log(`[RemoteShip #${this.shipCount}] → POST ${this.endpoint}`);
    console.log(`[RemoteShip] payload: ${JSON.stringify(payload)}`);
  }

  /** Expose shipping stats for observability */
  get totalShipped(): number {
    return this.shipCount;
  }
}
