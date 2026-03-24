import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  LogLevel,
  type LogEntry,
  type Logger,
  ConsoleLogger,
  LoggerDecorator,
  TimestampDecorator,
  LogLevelDecorator,
  ColorDecorator,
  JsonFormatDecorator,
  RemoteShipDecorator,
  withTimestamp,
  withMinLevel,
  withContext,
  pipe,
} from './decorator.js';

// ─── Test helpers ─────────────────────────────────────────────────────────────

/**
 * CapturingLogger — a test double that captures all log entries.
 * Used instead of ConsoleLogger so we can assert on what was logged
 * without touching real console output.
 */
class CapturingLogger implements Logger {
  readonly entries: LogEntry[] = [];

  log(entry: LogEntry): void {
    this.entries.push(entry);
  }

  get lastEntry(): LogEntry {
    return this.entries[this.entries.length - 1];
  }

  get count(): number {
    return this.entries.length;
  }

  clear(): void {
    this.entries.length = 0;
  }
}

const infoEntry: LogEntry = {
  level: LogLevel.INFO,
  message: 'Server started',
};

const debugEntry: LogEntry = {
  level: LogLevel.DEBUG,
  message: 'Loading config',
};

const errorEntry: LogEntry = {
  level: LogLevel.ERROR,
  message: 'Disk full',
  context: { path: '/var/log' },
};

// ─── Test 1: Core Behavior — Decorators enrich and delegate ──────────────────

describe('Decorator: core behavior — each decorator enriches and delegates', () => {
  it('TimestampDecorator adds a timestamp to entries without one', () => {
    const capture = new CapturingLogger();
    const logger = new TimestampDecorator(capture);

    logger.log(infoEntry);

    expect(capture.count).toBe(1);
    expect(capture.lastEntry.timestamp).toBeInstanceOf(Date);
    expect(capture.lastEntry.message).toBe('Server started');
    expect(capture.lastEntry.level).toBe(LogLevel.INFO);
  });

  it('TimestampDecorator preserves an existing timestamp', () => {
    const capture = new CapturingLogger();
    const logger = new TimestampDecorator(capture);
    const fixedTime = new Date('2024-01-15T10:00:00.000Z');

    logger.log({ ...infoEntry, timestamp: fixedTime });

    expect(capture.lastEntry.timestamp).toBe(fixedTime); // same reference — not replaced
  });

  it('LogLevelDecorator passes entries at or above the minimum level', () => {
    const capture = new CapturingLogger();
    const logger = new LogLevelDecorator(capture, LogLevel.WARN);

    logger.log({ level: LogLevel.WARN,  message: 'warning' });
    logger.log({ level: LogLevel.ERROR, message: 'error' });

    expect(capture.count).toBe(2);
  });

  it('LogLevelDecorator blocks entries below the minimum level', () => {
    const capture = new CapturingLogger();
    const logger = new LogLevelDecorator(capture, LogLevel.WARN);

    logger.log(debugEntry);                               // DEBUG < WARN
    logger.log(infoEntry);                                // INFO < WARN

    expect(capture.count).toBe(0); // both blocked
  });

  it('ColorDecorator wraps message in ANSI codes without changing level or context', () => {
    const capture = new CapturingLogger();
    const logger = new ColorDecorator(capture);

    logger.log(infoEntry);

    expect(capture.lastEntry.message).toContain(infoEntry.message);
    expect(capture.lastEntry.message).toContain('\x1b['); // ANSI escape code present
    expect(capture.lastEntry.level).toBe(LogLevel.INFO);  // level unchanged
  });

  it('ColorDecorator uses different colors for different levels', () => {
    const capture = new CapturingLogger();
    const logger = new ColorDecorator(capture);

    const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];
    for (const level of levels) {
      logger.log({ level, message: 'test' });
    }

    const messages = capture.entries.map(e => e.message);
    // Each should contain the base message but with different ANSI prefixes
    const uniquePrefixes = new Set(messages.map(m => m.slice(0, 7)));
    expect(uniquePrefixes.size).toBe(4); // 4 different color codes
  });

  it('RemoteShipDecorator delegates to wrapped logger AND logs shipping message', () => {
    const capture = new CapturingLogger();
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const logger = new RemoteShipDecorator(capture, 'https://logs.example.com');

    logger.log(infoEntry);

    // The wrapped logger received the entry
    expect(capture.count).toBe(1);
    expect(capture.lastEntry).toEqual(infoEntry);

    // The remote ship log was emitted
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('https://logs.example.com'),
    );

    consoleSpy.mockRestore();
  });
});

// ─── Test 2: Decorator composition (chain behavior) ──────────────────────────

describe('Decorator: composition — behaviors stack in the correct order', () => {
  it('TimestampDecorator + LogLevelDecorator: filtered entries never reach capture', () => {
    const capture = new CapturingLogger();
    // Order: level filter wraps timestamp wraps capture
    // DEBUG entry → gets timestamp → hits level filter (WARN) → blocked
    const logger = new LogLevelDecorator(
      new TimestampDecorator(capture),
      LogLevel.WARN,
    );

    logger.log(debugEntry); // should be blocked
    logger.log(infoEntry);  // should be blocked

    expect(capture.count).toBe(0);
  });

  it('TimestampDecorator + LogLevelDecorator: passing entries reach capture with timestamp', () => {
    const capture = new CapturingLogger();
    const logger = new LogLevelDecorator(
      new TimestampDecorator(capture),
      LogLevel.WARN,
    );

    logger.log({ level: LogLevel.ERROR, message: 'critical' });

    expect(capture.count).toBe(1);
    expect(capture.lastEntry.timestamp).toBeInstanceOf(Date);
  });

  it('three-layer chain: timestamp + level + color all apply to passing entries', () => {
    const capture = new CapturingLogger();
    const logger = new ColorDecorator(
      new LogLevelDecorator(
        new TimestampDecorator(capture),
        LogLevel.INFO,
      ),
    );

    logger.log(infoEntry);

    expect(capture.count).toBe(1);
    expect(capture.lastEntry.timestamp).toBeInstanceOf(Date);        // timestamp added
    expect(capture.lastEntry.message).toContain('\x1b[');             // color applied
    expect(capture.lastEntry.level).toBe(LogLevel.INFO);             // level preserved
  });

  it('chain with context preserved across multiple decorators', () => {
    const capture = new CapturingLogger();
    const logger = new TimestampDecorator(
      new ColorDecorator(capture),
    );

    logger.log(errorEntry);

    expect(capture.lastEntry.context).toEqual({ path: '/var/log' }); // context preserved
  });

  it('same base logger can be wrapped differently for dev vs prod — independent chains', () => {
    const devCapture = new CapturingLogger();
    const prodCapture = new CapturingLogger();

    const devLogger = new LogLevelDecorator(devCapture, LogLevel.DEBUG);
    const prodLogger = new LogLevelDecorator(prodCapture, LogLevel.ERROR);

    devLogger.log(debugEntry);
    prodLogger.log(debugEntry);
    devLogger.log(errorEntry);
    prodLogger.log(errorEntry);

    expect(devCapture.count).toBe(2);   // dev sees DEBUG + ERROR
    expect(prodCapture.count).toBe(1);  // prod only sees ERROR
  });
});

// ─── Test 3: Extensibility — new decorator without modifying existing code ────

describe('Decorator: extensibility — new ConcreteDecorator requires zero changes to existing code', () => {
  /**
   * SamplingDecorator is a brand-new decorator introduced entirely within
   * this test. It proves that the pattern is open for extension without
   * modifying any existing decorator or the ConsoleLogger.
   *
   * SamplingDecorator drops a configurable percentage of log entries (for
   * high-volume logs where full capture is too expensive).
   */
  class SamplingDecorator extends LoggerDecorator {
    private callCount = 0;

    constructor(
      wrapped: Logger,
      private readonly sampleEvery: number, // forward 1 out of every N entries
    ) {
      super(wrapped);
    }

    log(entry: LogEntry): void {
      this.callCount++;
      if (this.callCount % this.sampleEvery === 0) {
        this.wrapped.log(entry); // only forward every Nth entry
      }
    }
  }

  it('SamplingDecorator forwards only every Nth entry', () => {
    const capture = new CapturingLogger();
    const logger = new SamplingDecorator(capture, 3); // forward every 3rd

    for (let i = 0; i < 9; i++) {
      logger.log(infoEntry);
    }

    expect(capture.count).toBe(3); // entries 3, 6, 9 forwarded
  });

  it('SamplingDecorator is composable with existing decorators', () => {
    const capture = new CapturingLogger();
    // Timestamp → Sample (every 2nd) → capture
    const logger = new SamplingDecorator(
      new TimestampDecorator(capture),
      2,
    );

    logger.log(infoEntry); // dropped
    logger.log(infoEntry); // forwarded — gets timestamp
    logger.log(infoEntry); // dropped
    logger.log(infoEntry); // forwarded — gets timestamp

    expect(capture.count).toBe(2);
    expect(capture.entries[0].timestamp).toBeInstanceOf(Date);
    expect(capture.entries[1].timestamp).toBeInstanceOf(Date);
  });
});

// ─── Test 4: Functional variant (HOF / pipe) ─────────────────────────────────

describe('Functional Decorator: HOF variant behaves identically to OOP variant', () => {
  it('withTimestamp() adds timestamp to entries', () => {
    const capture = new CapturingLogger();
    const logger = withTimestamp()(capture);

    logger.log(infoEntry);

    expect(capture.lastEntry.timestamp).toBeInstanceOf(Date);
  });

  it('withMinLevel() blocks entries below threshold', () => {
    const capture = new CapturingLogger();
    const logger = withMinLevel(LogLevel.WARN)(capture);

    logger.log(debugEntry);
    logger.log(infoEntry);
    logger.log({ level: LogLevel.WARN, message: 'warning' });

    expect(capture.count).toBe(1);
    expect(capture.lastEntry.level).toBe(LogLevel.WARN);
  });

  it('withContext() merges context onto every entry', () => {
    const capture = new CapturingLogger();
    const logger = withContext({ service: 'auth', region: 'us-east-1' })(capture);

    logger.log(infoEntry);

    expect(capture.lastEntry.context).toMatchObject({
      service: 'auth',
      region: 'us-east-1',
    });
  });

  it('withContext() merges without clobbering existing context on the entry', () => {
    const capture = new CapturingLogger();
    const logger = withContext({ service: 'auth' })(capture);

    logger.log({ ...infoEntry, context: { requestId: 'req-42' } });

    expect(capture.lastEntry.context).toMatchObject({
      service: 'auth',
      requestId: 'req-42',
    });
  });

  it('pipe() composes multiple HOF decorators left-to-right (outermost first)', () => {
    const capture = new CapturingLogger();
    const logger = pipe(
      withTimestamp(),
      withMinLevel(LogLevel.INFO),
      withContext({ env: 'test' }),
    )(capture);

    logger.log(debugEntry); // filtered by minLevel
    logger.log(infoEntry);  // passes

    expect(capture.count).toBe(1);
    expect(capture.lastEntry.timestamp).toBeInstanceOf(Date);
    expect(capture.lastEntry.context).toMatchObject({ env: 'test' });
  });

  it('pipe() with empty middleware array returns the base logger unchanged', () => {
    const capture = new CapturingLogger();
    const logger = pipe()(capture);

    logger.log(infoEntry);

    expect(capture.count).toBe(1);
    expect(capture.lastEntry).toEqual(infoEntry);
  });
});

// ─── Test 5: Decorator identity — decorator IS-A Logger ──────────────────────

describe('Decorator: structural — decorator satisfies the Logger interface', () => {
  it('all decorators satisfy the Logger type at compile time', () => {
    const base = new ConsoleLogger();
    // These assignments would fail TypeScript compilation if any decorator
    // did not implement Logger — this test validates the type structure
    const d1: Logger = new TimestampDecorator(base);
    const d2: Logger = new LogLevelDecorator(base, LogLevel.INFO);
    const d3: Logger = new ColorDecorator(base);
    const d4: Logger = new RemoteShipDecorator(base, 'https://example.com');

    // All are usable as Logger — the key structural guarantee
    expect(typeof d1.log).toBe('function');
    expect(typeof d2.log).toBe('function');
    expect(typeof d3.log).toBe('function');
    expect(typeof d4.log).toBe('function');
  });

  it('a decorator wrapping another decorator satisfies Logger (recursive composition)', () => {
    const base = new ConsoleLogger();
    const nested: Logger = new TimestampDecorator(
      new ColorDecorator(
        new LogLevelDecorator(base, LogLevel.DEBUG),
      ),
    );

    // If the type system is satisfied, this compiles and runs
    expect(typeof nested.log).toBe('function');
  });
});
