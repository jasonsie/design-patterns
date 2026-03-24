/**
 * LinkedList<T> — Aggregate (Iterable collection).
 *
 * A singly-linked list that exposes an iterator without ever exposing node
 * internals to clients.  Implements the ES6 Iterable protocol directly so
 * for...of works on the list itself — a common production pattern.
 *
 * Re-exported from src so the example folder has a single source of truth.
 */
export { LinkedList } from '../../../src/iterator.js';
