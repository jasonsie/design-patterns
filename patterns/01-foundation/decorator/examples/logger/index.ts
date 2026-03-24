// Problem: A logging library that needs 5 composable features (timestamp, level
// filtering, color output, JSON formatting, remote shipping) would require 2^5 = 32
// subclasses to cover every combination using inheritance. Adding a 6th feature
// doubles that count again. The Decorator pattern solves this by wrapping objects
// at runtime — each decorator adds one behavior, and combinations are assembled
// at the call site with zero subclass explosion.

import { LogLevel, type Logger, type LogEntry } from './types/index.js';
import { ConsoleLogger } from './services/index.js';
import {
  TimestampDecorator,
  LogLevelDecorator,
  ColorDecorator,
  JsonFormatDecorator,
  RemoteShipDecorator,
} from './decorators/index.js';
import { buildLogger, printSectionHeader, colorize } from './utils/index.js';

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log(colorize('═══════════════════════════════════════════════════════', 'cyan'));
  console.log(colorize('  Decorator Pattern — Logger Combinations Demo', 'bold'));
  console.log(colorize('═══════════════════════════════════════════════════════', 'cyan'));
  console.log('\nScenario: One logging library. Five features. Zero class explosion.');
  console.log('Users compose exactly the features they need at the call site.\n');

  // ── Scenario 1: Development logger ─────────────────────────────────────────
  // A developer running locally wants: timestamp + all levels + color
  printSectionHeader('Scenario 1: Development Logger (timestamp + all levels + color)');

  const devLogger: Logger = new ColorDecorator(
    new LogLevelDecorator(
      new TimestampDecorator(new ConsoleLogger()),
      LogLevel.DEBUG,   // show everything in development
    ),
  );

  devLogger.log({ level: LogLevel.DEBUG, message: 'Loading .env configuration' });
  devLogger.log({ level: LogLevel.INFO,  message: 'HTTP server listening on :3000' });
  devLogger.log({ level: LogLevel.WARN,  message: 'JWT secret is using default value' });
  devLogger.log({ level: LogLevel.ERROR, message: 'Redis connection refused', context: { host: 'localhost', port: 6379 } });

  // ── Scenario 2: Production logger (JSON + remote shipping, WARN+ only) ──────
  printSectionHeader('Scenario 2: Production Logger (JSON + remote ship, WARN+ only)');

  // Chain order matters: level filter must be OUTERMOST so filtered entries
  // never reach JsonFormatDecorator (which writes to stdout directly).
  // outer → inner: LevelFilter → RemoteShip → JsonFormat → Timestamp → Console
  const prodLogger: Logger = new LogLevelDecorator(
    new RemoteShipDecorator(
      new JsonFormatDecorator(
        new TimestampDecorator(new ConsoleLogger()),
      ),
      'https://ingest.datadog.com/api/v2/logs',
      LogLevel.ERROR,   // only ERROR entries get shipped remotely
    ),
    LogLevel.WARN,  // production: only warnings and errors
  );

  prodLogger.log({ level: LogLevel.DEBUG, message: 'Cache hit for key user:42' });  // filtered out
  prodLogger.log({ level: LogLevel.INFO,  message: 'Payment processed successfully' }); // filtered out
  prodLogger.log({ level: LogLevel.WARN,  message: 'Response time > 2000ms', context: { endpoint: '/api/checkout', ms: 2347 } });
  prodLogger.log({ level: LogLevel.ERROR, message: 'Database write failed', context: { table: 'orders', retries: 3 } });

  // ── Scenario 3: Structured logging for a background worker ──────────────────
  // A cron job that only needs timestamps + level filter (no color, no remote)
  printSectionHeader('Scenario 3: Background Worker Logger (timestamp + INFO+ only)');

  const workerLogger: Logger = new LogLevelDecorator(
    new TimestampDecorator(new ConsoleLogger()),
    LogLevel.INFO,
  );

  const jobContext: LogEntry = {
    level: LogLevel.INFO,
    message: 'Email batch job started',
    context: { batchSize: 1500, queue: 'transactional' },
  };
  workerLogger.log(jobContext);
  workerLogger.log({ level: LogLevel.DEBUG, message: 'Processing email #1 of 1500' }); // filtered
  workerLogger.log({ level: LogLevel.INFO,  message: 'Email batch job completed', context: { sent: 1498, failed: 2 } });
  workerLogger.log({ level: LogLevel.WARN,  message: '2 emails bounced', context: { reason: 'invalid_address' } });

  // ── Scenario 4: Config-driven assembly via factory utility ──────────────────
  printSectionHeader('Scenario 4: Config-Driven Logger (built from LoggerConfig)');

  const configLogger = buildLogger({
    minLevel:        LogLevel.INFO,
    enableTimestamp: true,
    enableColor:     false,
    enableJson:      true,
    remoteEndpoint:  'https://logs.example.com/ingest',
  });

  configLogger.log({ level: LogLevel.INFO,  message: 'Config-driven logger initialized' });
  configLogger.log({ level: LogLevel.ERROR, message: 'Upstream service unhealthy', context: { service: 'auth', status: 503 } });

  // ── Scenario 5: Demonstrate same base — different wrappers simultaneously ───
  printSectionHeader('Scenario 5: Same Message — Three Different Decorator Chains');

  const base = new ConsoleLogger();
  const chain1: Logger = new TimestampDecorator(base);
  const chain2: Logger = new ColorDecorator(new TimestampDecorator(base));
  const chain3: Logger = new JsonFormatDecorator(new TimestampDecorator(base));

  const sharedEntry: LogEntry = { level: LogLevel.INFO, message: 'Health check OK' };

  console.log('\nChain 1 — timestamp only:');
  chain1.log(sharedEntry);

  console.log('\nChain 2 — timestamp + color:');
  chain2.log(sharedEntry);

  console.log('\nChain 3 — timestamp + JSON:');
  chain3.log(sharedEntry);

  // ── Summary ─────────────────────────────────────────────────────────────────
  console.log('\n' + colorize('═══════════════════════════════════════════════════════', 'cyan'));
  console.log(colorize('  Key Takeaways', 'bold'));
  console.log(colorize('═══════════════════════════════════════════════════════', 'cyan'));
  console.log('  1. ConsoleLogger never changed — it has no knowledge of decorators.');
  console.log('  2. Each decorator adds exactly one behavior and delegates the rest.');
  console.log('  3. 5 decorators cover 2^5 = 32 combinations. No class explosion.');
  console.log('  4. Combinations are assembled at the call site, not in a class hierarchy.');
  console.log('  5. buildLogger() shows config-driven assembly — also without subclassing.\n');
}

main().catch(console.error);
