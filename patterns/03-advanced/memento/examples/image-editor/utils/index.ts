/**
 * Memento Pattern — Image Editor Example
 * utils/index.ts
 *
 * Shared display helpers for the image-editor demo runner.
 */

import type { HistoryEntry } from '../types/index.js';

/** Print a section header to stdout */
export function printHeader(title: string): void {
  const bar = '─'.repeat(title.length + 4);
  console.log(`\n┌${bar}┐`);
  console.log(`│  ${title}  │`);
  console.log(`└${bar}┘`);
}

/** Print a top-level banner to stdout */
export function printBanner(title: string): void {
  const bar = '═'.repeat(title.length + 4);
  console.log(`╔${bar}╗`);
  console.log(`║  ${title}  ║`);
  console.log(`╚${bar}╝`);
}

/** Format a HistoryEntry list as a readable string */
export function formatHistoryEntries(entries: HistoryEntry[]): string {
  if (entries.length === 0) return '  (empty)';
  return entries
    .map(e => `  [${e.index}] "${e.label || '(unlabeled)'}" @ ${e.timestamp.toISOString()}`)
    .join('\n');
}

/** Pad a string on the right to a fixed width */
export function padRight(str: string, width: number): string {
  return str.length >= width ? str : str + ' '.repeat(width - str.length);
}
