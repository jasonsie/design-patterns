/**
 * Iterator Pattern — Multi-collection Traversal
 * Shared types and interfaces used across all collections and iterators.
 */

// ─── Re-export core iterator interface from src ───────────────────────────────
// The Iterator<T> interface lives in src/iterator.ts and is the stable
// abstraction that every concrete iterator in this example implements.
export type { Iterator } from '../../../src/iterator.js';

// ─── Domain types ─────────────────────────────────────────────────────────────

/** A numeric value used throughout the traversal demos. */
export type NumberValue = number;

/** A label + collection pair used for uniform demo rendering. */
export interface LabeledCollection {
  label: string;
  items: Iterable<NumberValue>;
}

/** Result shape returned by aggregate utility functions. */
export interface AggregateStats {
  sum: NumberValue;
  max: NumberValue;
  count: number;
}
