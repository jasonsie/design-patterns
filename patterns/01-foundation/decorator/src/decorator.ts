/**
 * Decorator Pattern — Logger Domain
 *
 * Intent (GoF): Attach additional responsibilities to an object dynamically.
 * Decorators provide a flexible alternative to subclassing for extending
 * functionality.
 *
 * Participants:
 *   - Logger              : the Component interface
 *   - ConsoleLogger       : ConcreteComponent — the base object being decorated
 *   - LoggerDecorator     : Decorator abstract class — holds a wrapped Logger reference
 *   - TimestampDecorator,
 *     LogLevelDecorator,
 *     ColorDecorator,
 *     JsonFormatDecorator : ConcreteDecorators — each adds one behavior
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

export enum LogLevel {
  DEBUG = 0,
  INFO  = 1,
  WARN  = 2,
  ERROR = 3,
}

export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly timestamp?: Date;
  readonly context?: Record<string, unknown>;
}

// ─── Component interface ──────────────────────────────────────────────────────

/**
 * Logger — the Component interface.
 *
 * This is the stable contract that both ConcreteComponents and Decorators
 * must implement. It is intentionally lean: the fewer methods here, the
 * fewer methods every decorator must implement.
 */
export interface Logger {
  log(entry: LogEntry): void;
}

// ─── ConcreteComponent ───────────────────────────────────────────────────────

/**
 * ConsoleLogger — the ConcreteComponent.
 *
 * This is the "real" object that does the actual work. All decorators
 * ultimately delegate to this (or to another Logger wrapping it).
 * It knows nothing about decorators.
 */
export class ConsoleLogger implements Logger {
  log(entry: LogEntry): void {
    const levelName = LogLevel[entry.level];
    const ts = entry.timestamp ? entry.timestamp.toISOString() : '';
    const ctx = entry.context ? ` ${JSON.stringify(entry.context)}` : '';
    const tsPrefix = ts ? `[${ts}] ` : '';
    console.log(`${tsPrefix}[${levelName}] ${entry.message}${ctx}`);
  }
}

// ─── Abstract Decorator ───────────────────────────────────────────────────────

/**
 * LoggerDecorator — the abstract Decorator.
 *
 * Implements Logger (same interface as ConcreteComponent) and holds a
 * reference to another Logger (the "wrapped" object). Subclasses override
 * log() to add their own behavior before or after calling this.wrapped.log().
 *
 * This is the structural heart of the pattern — the wrapped field is what
 * makes recursive composition possible.
 */
export abstract class LoggerDecorator implements Logger {
  constructor(protected readonly wrapped: Logger) {}
  abstract log(entry: LogEntry): void;
}

// ─── ConcreteDecorator 1: Timestamp ──────────────────────────────────────────

/**
 * TimestampDecorator — ConcreteDecorator.
 *
 * Enriches the LogEntry with the current timestamp before delegating.
 * If the entry already has a timestamp, it is preserved.
 */
export class TimestampDecorator extends LoggerDecorator {
  log(entry: LogEntry): void {
    const enriched: LogEntry = {
      ...entry,
      timestamp: entry.timestamp ?? new Date(),
    };
    this.wrapped.log(enriched); // delegate with enriched entry
  }
}

// ─── ConcreteDecorator 2: Log Level Filter ────────────────────────────────────

/**
 * LogLevelDecorator — ConcreteDecorator.
 *
 * Filters out entries below a configured minimum level.
 * This is a "guard" decorator — it may short-circuit the chain.
 */
export class LogLevelDecorator extends LoggerDecorator {
  constructor(
    wrapped: Logger,
    private readonly minLevel: LogLevel,
  ) {
    super(wrapped);
  }

  log(entry: LogEntry): void {
    if (entry.level >= this.minLevel) {
      this.wrapped.log(entry); // only delegate if level passes the filter
    }
    // else: swallow the entry — do not call wrapped.log()
  }
}

// ─── ConcreteDecorator 3: Color ───────────────────────────────────────────────

/** ANSI escape codes for terminal color output */
const ANSI = {
  reset:  '\x1b[0m',
  gray:   '\x1b[90m',
  cyan:   '\x1b[36m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
} as const;

/**
 * ColorDecorator — ConcreteDecorator.
 *
 * Wraps the message in ANSI color codes based on log level.
 * Does not modify other fields — pure presentation concern.
 */
export class ColorDecorator extends LoggerDecorator {
  log(entry: LogEntry): void {
    const color = this.colorForLevel(entry.level);
    const colored: LogEntry = {
      ...entry,
      message: `${color}${entry.message}${ANSI.reset}`,
    };
    this.wrapped.log(colored);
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

// ─── ConcreteDecorator 4: JSON Format ────────────────────────────────────────

/**
 * JsonFormatDecorator — ConcreteDecorator.
 *
 * Instead of enriching the entry, it captures the entry and writes JSON
 * directly to stdout, bypassing the wrapped logger's formatting.
 *
 * Note: This decorator "intercepts" the chain for formatting purposes.
 * It still calls wrapped.log() to allow further decorators (e.g., RemoteShip)
 * to process the same entry.
 */
export class JsonFormatDecorator extends LoggerDecorator {
  log(entry: LogEntry): void {
    const serialized = JSON.stringify({
      level: LogLevel[entry.level],
      message: entry.message,
      timestamp: entry.timestamp?.toISOString() ?? new Date().toISOString(),
      ...(entry.context ? { context: entry.context } : {}),
    });
    console.log(serialized); // write JSON output directly
    this.wrapped.log(entry); // still delegate for further processing (e.g., remote shipping)
  }
}

// ─── ConcreteDecorator 5: Remote Shipping (simulated) ────────────────────────

/**
 * RemoteShipDecorator — ConcreteDecorator.
 *
 * Forwards log entries to a remote endpoint after delegating to the wrapped
 * logger. In production this would be a fire-and-forget fetch() call.
 * Here we simulate the network call with a console message.
 *
 * This is a "post-processing" decorator — it first lets the chain complete
 * (wrapped.log), then performs its own side-effect.
 */
export class RemoteShipDecorator extends LoggerDecorator {
  constructor(
    wrapped: Logger,
    private readonly endpoint: string,
  ) {
    super(wrapped);
  }

  log(entry: LogEntry): void {
    this.wrapped.log(entry); // local logging first

    // Fire-and-forget remote shipping (simulated)
    const payload = {
      level: LogLevel[entry.level],
      message: entry.message,
      timestamp: entry.timestamp?.toISOString() ?? new Date().toISOString(),
    };
    console.log(`[RemoteShip] → ${this.endpoint} ${JSON.stringify(payload)}`);
  }
}

// ─── Functional Variant (HOF / Middleware style) ──────────────────────────────

/**
 * Functional Decorator — the HOF variant.
 *
 * In TypeScript, when the Component interface has only one method, a decorator
 * can be expressed as a higher-order function: (Logger) => Logger.
 *
 * This is equivalent to the class-based Decorator but uses closures instead
 * of inheritance. It is composable with utility functions like pipe().
 *
 * This is the style used in Express/Koa middleware and React HOCs.
 */
export type LoggerMiddleware = (next: Logger) => Logger;

/** HOF decorator: prepends a timestamp to every log entry */
export function withTimestamp(): LoggerMiddleware {
  return (next: Logger): Logger => ({
    log(entry: LogEntry): void {
      next.log({ ...entry, timestamp: entry.timestamp ?? new Date() });
    },
  });
}

/** HOF decorator: filters entries below minLevel */
export function withMinLevel(minLevel: LogLevel): LoggerMiddleware {
  return (next: Logger): Logger => ({
    log(entry: LogEntry): void {
      if (entry.level >= minLevel) {
        next.log(entry);
      }
    },
  });
}

/** HOF decorator: adds a fixed context object to every entry */
export function withContext(context: Record<string, unknown>): LoggerMiddleware {
  return (next: Logger): Logger => ({
    log(entry: LogEntry): void {
      next.log({ ...entry, context: { ...context, ...entry.context } });
    },
  });
}

/**
 * pipe — composes an array of LoggerMiddleware functions left-to-right.
 *
 * Usage: pipe(withTimestamp(), withMinLevel(LogLevel.INFO))(new ConsoleLogger())
 *
 * The first middleware in the array is the outermost wrapper (runs first).
 * This mirrors Express's app.use() order.
 */
export function pipe(...middlewares: LoggerMiddleware[]): (base: Logger) => Logger {
  return (base: Logger): Logger =>
    middlewares.reduceRight((acc, mw) => mw(acc), base);
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

function demo(): void {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Decorator Pattern Demo — Logger Domain');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant ──────────────────────────────────────────────────────────

  console.log('\n── OOP Variant: Composing decorators ─────────────────');

  // Stack 1: Development logger — timestamp + level filter (DEBUG+) + color
  const devLogger: Logger = new ColorDecorator(
    new LogLevelDecorator(
      new TimestampDecorator(new ConsoleLogger()),
      LogLevel.DEBUG,
    ),
  );

  devLogger.log({ level: LogLevel.DEBUG, message: 'Loading config from .env' });
  devLogger.log({ level: LogLevel.INFO,  message: 'Server started on port 3000' });
  devLogger.log({ level: LogLevel.WARN,  message: 'Deprecated API called' });
  devLogger.log({ level: LogLevel.ERROR, message: 'Database connection failed' });

  console.log('\n── OOP Variant: Production logger (JSON + remote) ────');

  // Stack 2: Production logger — timestamp + level filter (WARN+) + JSON + remote ship
  // Level filter is outermost so filtered entries never trigger JSON output or shipping
  const prodLogger: Logger = new LogLevelDecorator(
    new RemoteShipDecorator(
      new JsonFormatDecorator(
        new TimestampDecorator(new ConsoleLogger()),
      ),
      'https://logs.example.com/ingest',
    ),
    LogLevel.WARN,
  );

  prodLogger.log({ level: LogLevel.INFO,  message: 'This is filtered out' });
  prodLogger.log({ level: LogLevel.ERROR, message: 'Payment failed', context: { orderId: 'order-42' } });

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant: HOF / pipe composition ────────');

  const functionalLogger = pipe(
    withTimestamp(),
    withMinLevel(LogLevel.INFO),
    withContext({ service: 'api-gateway', version: '2.1.0' }),
  )(new ConsoleLogger());

  functionalLogger.log({ level: LogLevel.DEBUG, message: 'This will be filtered' });
  functionalLogger.log({ level: LogLevel.INFO,  message: 'Request received' });
  functionalLogger.log({ level: LogLevel.ERROR, message: 'Upstream timeout', context: { upstream: 'auth-service' } });

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: ConsoleLogger never changed.');
  console.log('  Each combination is assembled at the call site.');
  console.log('  Zero class explosion: 5 decorators cover 2^5 combinations.');
  console.log('═══════════════════════════════════════════════════════');
}

demo();
