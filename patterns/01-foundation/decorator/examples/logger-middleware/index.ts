/**
 * Decorator Pattern — Real-World Example
 * Domain: Logger Middleware Pipeline
 *
 * Run: npx tsx patterns/decorator/examples/logger-middleware/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Problem: Without Decorator, adding logger combinations causes class explosion
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   // Naive inheritance approach — combinatorial nightmare:
 *   class TimestampLogger extends ConsoleLogger { ... }
 *   class TimestampColorLogger extends ConsoleLogger { ... }
 *   class TimestampColorJsonLogger extends ConsoleLogger { ... }
 *   class TimestampJsonLogger extends ConsoleLogger { ... }
 *   class WarnTimestampColorLogger extends ConsoleLogger { ... }
 *   // ... up to 2^N classes for N features. Each new feature DOUBLES the count.
 *
 * You need 5 logger behaviors (timestamp, level filter, color, JSON, remote ship).
 * Different endpoints need different combinations:
 *   - Dev console: timestamp + color + DEBUG+
 *   - Prod structured: timestamp + JSON + WARN+ + remote ship
 *   - CI/CD: timestamp + level filter INFO+ only
 *
 * With inheritance you'd need up to 32 subclasses.
 * With Decorator you need 5 decorator classes — one per concern.
 * Combinations are assembled at the call site, not in the class hierarchy.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Solution: Decorator pattern — compose behaviors by wrapping objects
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Each decorator:
 *   1. Implements the same Logger interface as the base
 *   2. Holds a reference to another Logger (the "next" in the chain)
 *   3. Performs its one responsibility
 *   4. Delegates to the wrapped logger
 *
 * The chain is assembled by the caller — maximum flexibility, zero class sprawl.
 */

import { LogLevel } from './types';
import {
  TimestampDecorator,
  LogLevelFilterDecorator,
  JsonFormatDecorator,
  ColorDecorator,
} from './decorators';
import { ConsoleLogger } from './services';
import { separator, buildLogger, makeEntry } from './utils';

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Decorator Pattern — Logger Middleware Pipeline Demo    ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const base = new ConsoleLogger();

  // ── Scene 1: Development logger — color + timestamp + DEBUG+ ─────────────

  separator('Scene 1: Development console logger');
  console.log('  Chain: LogLevelFilter(DEBUG+) → Color → Timestamp → ConsoleLogger\n');

  /**
   * Assembly order (outer to inner):
   *   LogLevelFilter wraps ColorDecorator wraps TimestampDecorator wraps base
   *
   * Execution order when log() is called:
   *   1. LogLevelFilter checks level — passes DEBUG+
   *   2. ColorDecorator wraps message in ANSI codes
   *   3. TimestampDecorator adds current timestamp
   *   4. ConsoleLogger prints the formatted line
   */
  const devLogger = new LogLevelFilterDecorator(
    new ColorDecorator(
      new TimestampDecorator(base),
    ),
    LogLevel.DEBUG,
  );

  devLogger.log(makeEntry(LogLevel.DEBUG, 'Loading .env config'));
  devLogger.log(makeEntry(LogLevel.INFO,  'Server started on port 3000'));
  devLogger.log(makeEntry(LogLevel.WARN,  'JWT expiry < 1 hour', { userId: 'u-42' }));
  devLogger.log(makeEntry(LogLevel.ERROR, 'Redis connection refused', { host: 'redis:6379' }));

  // ── Scene 2: Production logger — JSON + timestamp + WARN+ ────────────────

  separator('Scene 2: Production structured logger (JSON output)');
  console.log('  Chain: LogLevelFilter(WARN+) → Timestamp → JsonFormat → ConsoleLogger\n');
  console.log('  (JsonFormatDecorator writes JSON directly; ConsoleLogger output suppressed below)\n');

  /**
   * In production, we want:
   *   - Only WARN+ entries (noise reduction)
   *   - Timestamps on every entry
   *   - JSON format for log aggregators (Datadog, CloudWatch, ELK)
   *
   * Note: JsonFormatDecorator writes JSON then delegates to wrapped.log().
   * The ConsoleLogger at the bottom will also run — producing a second line.
   * In production you'd replace ConsoleLogger with a no-op sink or a
   * remote-shipping transport instead.
   */
  const prodLogger = new LogLevelFilterDecorator(
    new TimestampDecorator(
      new JsonFormatDecorator(base),
    ),
    LogLevel.WARN,
  );

  prodLogger.log(makeEntry(LogLevel.INFO,  'Health check — filtered out'));
  prodLogger.log(makeEntry(LogLevel.WARN,  'Slow query detected', { queryMs: 2340, table: 'orders' }));
  prodLogger.log(makeEntry(LogLevel.ERROR, 'Payment gateway timeout', { provider: 'stripe', orderId: 'ord-99' }));

  // ── Scene 3: CI/CD minimal logger — no color, INFO+ ──────────────────────

  separator('Scene 3: CI/CD logger — minimal, no color, INFO+');
  console.log('  Chain: LogLevelFilter(INFO+) → Timestamp → ConsoleLogger\n');

  const ciLogger = new LogLevelFilterDecorator(
    new TimestampDecorator(base),
    LogLevel.INFO,
  );

  ciLogger.log(makeEntry(LogLevel.DEBUG, 'Cache warm-up — filtered'));
  ciLogger.log(makeEntry(LogLevel.INFO,  'Build step 3/5: type check passed'));
  ciLogger.log(makeEntry(LogLevel.INFO,  'Build step 4/5: tests passed'));
  ciLogger.log(makeEntry(LogLevel.ERROR, 'Build step 5/5: deploy failed', { exitCode: 1 }));

  // ── Scene 4: Config-driven assembly ──────────────────────────────────────

  separator('Scene 4: Config-driven logger assembly (feature flags / env vars)');

  /**
   * In real applications, logger configuration comes from environment variables
   * or a feature flag service — not from hardcoded chains in application code.
   *
   * buildLogger() in utils/ demonstrates how to assemble a decorator chain
   * from a plain config object: read config → call buildLogger() → use logger.
   *
   * Same ConsoleLogger base, different chain assembled from config.
   */

  const devConfig = {
    minLevel: LogLevel.DEBUG,
    enableTimestamp: true,
    enableColor: true,
    enableJson: false,
  };

  const prodConfig = {
    minLevel: LogLevel.WARN,
    enableTimestamp: true,
    enableColor: false,
    enableJson: true,
  };

  const configDrivenDev  = buildLogger(base, devConfig);
  const configDrivenProd = buildLogger(base, prodConfig);

  console.log('\n  Dev config logger (color, DEBUG+):');
  configDrivenDev.log(makeEntry(LogLevel.INFO,  'Config-driven dev log'));

  console.log('\n  Prod config logger (JSON, WARN+):');
  configDrivenProd.log(makeEntry(LogLevel.ERROR, 'Config-driven prod error', { code: 500 }));

  // ── Scene 5: Same base, three independent chains ──────────────────────────

  separator('Scene 5: Same ConsoleLogger, three independent chains — no interference');

  /**
   * The Decorator pattern guarantees that decorating an object does NOT affect
   * other references to that object. Three separate chains share the same
   * ConsoleLogger instance, but each chain behaves independently.
   *
   * This is impossible with inheritance — subclassing a shared base and
   * changing behavior in one subclass can inadvertently affect others.
   */

  const verboseLogger = new LogLevelFilterDecorator(
    new ColorDecorator(new TimestampDecorator(base)),
    LogLevel.DEBUG,
  );

  const quietLogger = new LogLevelFilterDecorator(base, LogLevel.ERROR);

  const structuredLogger = new LogLevelFilterDecorator(
    new TimestampDecorator(new JsonFormatDecorator(base)),
    LogLevel.WARN,
  );

  const testEvent = makeEntry(LogLevel.WARN, 'Memory usage at 85%', { heapMB: 850 });

  console.log('\n  verbose (DEBUG+, color, timestamp):');
  verboseLogger.log(testEvent);

  console.log('\n  quiet (ERROR+ only):');
  quietLogger.log(testEvent); // filtered — no output

  console.log('  (quiet logger: no output — WARN is below ERROR threshold)\n');

  console.log('  structured (WARN+, JSON):');
  structuredLogger.log(testEvent);

  // ── Summary ───────────────────────────────────────────────────────────────

  separator('Summary — What Decorator achieved');

  console.log(`
  ConsoleLogger was written ONCE and never modified.

  5 concrete behaviors composed into unlimited combinations:
    TimestampDecorator      — adds ISO timestamp to every entry
    LogLevelFilterDecorator — gates entries below a minimum level
    JsonFormatDecorator     — serializes as structured JSON
    ColorDecorator          — applies ANSI colors per severity
    (+ any future decorator — zero existing code changes required)

  3 different endpoint configurations assembled at runtime.
  Zero subclasses created. Zero if/else chains in ConsoleLogger.
  Each new decorator adds ONE class, not 2^N classes.
  `);
}

main().catch(console.error);
