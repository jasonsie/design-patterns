/**
 * ReverseIterator — Decorator Iterator.
 *
 * Wraps any Iterator<T>, eagerly collects all elements, then yields them in
 * reverse order.  The client still sees the same Iterator<T> interface —
 * this is the Decorator pattern applied within the Iterator pattern.
 *
 * Re-exported from src so the example folder has a single source of truth.
 */
export { ReverseIterator } from '../../../src/iterator.js';
