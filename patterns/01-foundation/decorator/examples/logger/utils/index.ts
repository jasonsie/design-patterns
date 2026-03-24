/**
 * utils/index.ts
 *
 * Pure helper functions for the logger example.
 * No pattern classes here — only formatting, coloring, and factory helpers.
 */

import {
  LogLevel,
  type Logger,
  type LoggerConfig,
} from '../types/index.js';
import { ConsoleLogger } from '../services/index.js';
import {
  TimestampDecorator,
  LogLevelDecorator,
  ColorDecorator,
  JsonFormatDecorator,
  RemoteShipDecorator,
} from '../decorators/index.js';

// ─── Formatting helpers ───────────────────────────────────────────────────────

/**
 * formatTimestamp — returns an ISO-8601 string from a Date.
 * Exported so decorators and the entry point can format timestamps consistently.
 */
export function formatTimestamp(date: Date): string {
  return date.toISOString();
}

/**
 * levelLabel — returns the human-readable level name, padded to 5 chars.
 * Ensures aligned column output in multi-line logs.
 */
export function levelLabel(level: LogLevel): string {
  return LogLevel[level].padEnd(5);
}

// ─── ANSI color helpers ───────────────────────────────────────────────────────

const ANSI = {
  reset:  '\x1b[0m',
  gray:   '\x1b[90m',
  cyan:   '\x1b[36m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  bold:   '\x1b[1m',
} as const;

/**
 * colorize — wraps text in ANSI color codes for terminal output.
 * Used by the demo to print section headers.
 */
export function colorize(text: string, color: keyof typeof ANSI): string {
  return `${ANSI[color]}${text}${ANSI.reset}`;
}

// ─── Logger factory ───────────────────────────────────────────────────────────

/**
 * buildLogger — assembles a decorator chain from a LoggerConfig.
 *
 * This is a factory helper that turns a plain config object into a composed
 * Logger. It shows how the Decorator pattern works well with configuration-
 * driven assembly — no need for a Builder pattern when composition is this clean.
 *
 * The chain is assembled inside-out (innermost first):
 *   base → timestamp → levelFilter → [json | color] → [remote]
 */
export function buildLogger(config: LoggerConfig): Logger {
  // Start with the concrete base component (innermost)
  let logger: Logger = new ConsoleLogger();

  // Layer 1 (innermost): timestamp — add close to the base
  if (config.enableTimestamp) {
    logger = new TimestampDecorator(logger);
  }

  // Layer 2a: JSON format — wraps formatted output, before shipping
  if (config.enableJson) {
    logger = new JsonFormatDecorator(logger);
  }

  // Layer 2b: color (dev only — never combine with JSON in production)
  if (config.enableColor && !config.enableJson) {
    logger = new ColorDecorator(logger);
  }

  // Layer 3: remote shipping — wraps after formatting so it ships the right payload
  if (config.remoteEndpoint !== undefined) {
    logger = new RemoteShipDecorator(logger, config.remoteEndpoint, LogLevel.ERROR);
  }

  // Layer 4 (outermost): level filter — gates the entire chain, no work done for filtered entries
  logger = new LogLevelDecorator(logger, config.minLevel);

  return logger;
}

// ─── Print helpers ────────────────────────────────────────────────────────────

/** printSectionHeader — prints a bordered section title for the demo output */
export function printSectionHeader(title: string): void {
  const line = '─'.repeat(title.length + 4);
  console.log(`\n┌${line}┐`);
  console.log(`│  ${colorize(title, 'bold')}  │`);
  console.log(`└${line}┘`);
}
