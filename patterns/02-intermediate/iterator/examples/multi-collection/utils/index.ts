/**
 * Utility functions that work on ANY Iterable<number>.
 *
 * These functions are the primary demonstration of the Iterator pattern's
 * power: they are written once against the Iterable<T> abstraction and work
 * identically on arrays, linked lists, binary trees, UniqueSet — or any new
 * collection added in the future.
 *
 * Also exports lazy generator combinators (filterIterator, mapIterator) for
 * building pipelines without intermediate arrays.
 */

import type { AggregateStats, LabeledCollection } from '../types/index.js';

// ─── Lazy generator combinators ───────────────────────────────────────────────
// Re-exported from src so the example folder has a single source of truth.
export { filterIterator, mapIterator } from '../../../src/iterator.js';

// ─── Generic aggregate functions ──────────────────────────────────────────────

/**
 * Sum all numbers yielded by the iterable.
 * Works on arrays, linked lists, BSTs, UniqueSet — any Iterable<number>.
 */
export function sum(source: Iterable<number>): number {
  let total = 0;
  for (const n of source) total += n;
  return total;
}

/**
 * Return the maximum value yielded by the iterable.
 * Returns -Infinity for an empty source.
 */
export function max(source: Iterable<number>): number {
  let result = -Infinity;
  for (const n of source) if (n > result) result = n;
  return result;
}

/**
 * Count how many elements the iterable yields.
 */
export function count(source: Iterable<number>): number {
  let n = 0;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  for (const _ of source) n++;
  return n;
}

/**
 * Compute sum, max, and count in a single pass over the iterable.
 */
export function aggregateStats(source: Iterable<number>): AggregateStats {
  let total = 0;
  let maximum = -Infinity;
  let n = 0;
  for (const v of source) {
    total += v;
    if (v > maximum) maximum = v;
    n++;
  }
  return { sum: total, max: maximum, count: n };
}

/**
 * Print all elements of every labeled collection using a single for...of loop.
 * The loop body is identical regardless of the underlying data structure —
 * this is the core behavioural proof of the Iterator pattern.
 */
export function printAll(collections: LabeledCollection[]): void {
  for (const { label, items } of collections) {
    process.stdout.write(`  ${label.padEnd(26)}: `);
    for (const n of items) {
      process.stdout.write(`${n} `);
    }
    console.log();
  }
}
