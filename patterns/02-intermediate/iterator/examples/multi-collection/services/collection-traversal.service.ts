/**
 * CollectionTraversalService
 *
 * Orchestrates multi-collection traversal using the Iterator pattern.
 * Accepts any Iterable<number> — arrays, linked lists, BSTs, custom sets —
 * and exposes higher-level operations without knowing the concrete type.
 */

import type { AggregateStats, LabeledCollection } from '../types/index.js';
import { sum, max, count, aggregateStats } from '../utils/index.js';

export class CollectionTraversalService {
  /**
   * Compute aggregate statistics over a single collection in one pass.
   */
  stats(source: Iterable<number>): AggregateStats {
    return aggregateStats(source);
  }

  /**
   * Compare multiple labeled collections and return stats for each.
   * Demonstrates that the same service method handles every collection type.
   */
  compareAll(collections: LabeledCollection[]): Map<string, AggregateStats> {
    const results = new Map<string, AggregateStats>();
    for (const { label, items } of collections) {
      results.set(label, aggregateStats(items));
    }
    return results;
  }

  /**
   * Find the first element that satisfies the predicate, or undefined.
   * Single-pass, lazy — stops as soon as a match is found.
   */
  find(source: Iterable<number>, predicate: (n: number) => boolean): number | undefined {
    for (const n of source) {
      if (predicate(n)) return n;
    }
    return undefined;
  }

  /**
   * Collect all elements into a sorted array.
   * Useful for comparing iteration order across different collection types.
   */
  toSortedArray(source: Iterable<number>): number[] {
    return [...source].sort((a, b) => a - b);
  }

  // Convenience aliases that delegate to utilities

  sum   = (source: Iterable<number>): number => sum(source);
  max   = (source: Iterable<number>): number => max(source);
  count = (source: Iterable<number>): number => count(source);
}
