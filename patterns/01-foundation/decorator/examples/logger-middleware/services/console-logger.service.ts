// ConcreteComponent: the base logger that performs the actual console output.
// This class has no knowledge of decorators — it just formats and writes.

import { LogLevel, type Logger, type LogEntry } from '../types';

/**
 * ConsoleLogger — ConcreteComponent.
 *
 * This is the "real" object at the bottom of every decorator chain. All
 * decorators ultimately delegate to this (directly or transitively).
 *
 * It formats a LogEntry into a human-readable line and writes it to stdout
 * via console.log. The format is:
 *   [2024-01-15T10:00:00.000Z] [INFO] Request received {"service":"api"}
 *
 * Design note: keeping this class simple is important. If you add behavior
 * here (e.g., level filtering, timestamping), you'll duplicate logic that
 * belongs in decorators, making the pattern less composable.
 */
export class ConsoleLogger implements Logger {
  log(entry: LogEntry): void {
    const levelName = LogLevel[entry.level].padEnd(5);
    const ts = entry.timestamp ? `[${entry.timestamp.toISOString()}] ` : '';
    const ctx = entry.context != null ? ` ${JSON.stringify(entry.context)}` : '';
    console.log(`${ts}[${levelName}] ${entry.message}${ctx}`);
  }
}
