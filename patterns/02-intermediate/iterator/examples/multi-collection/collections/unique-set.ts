/**
 * UniqueSet<T> — a NEW collection added without touching any consumer.
 *
 * This file demonstrates the open/closed benefit of the Iterator pattern:
 * to make a new collection work with every generic function (sum, max, count,
 * for...of loops) we only need to implement [Symbol.iterator]().
 * Zero changes to any existing client code are required.
 */

import { ArrayIterator } from '../iterators/index.js';

/**
 * UniqueSet<T> — a minimal set-like collection that filters duplicates on add.
 *
 * Insertion order is preserved; duplicate values are silently ignored.
 * Implements ES6 Iterable<T> so it works natively with for...of, spread,
 * destructuring, and every generic utility that accepts Iterable<T>.
 */
export class UniqueSet<T> implements Iterable<T> {
  private readonly items: T[] = [];

  /**
   * Add a value.  If the value is already present it is silently ignored,
   * maintaining the set invariant without throwing.
   */
  add(value: T): void {
    if (!this.items.includes(value)) {
      this.items.push(value);
    }
  }

  /** Number of unique elements in the set. */
  get size(): number {
    return this.items.length;
  }

  /**
   * ES6 Iterable protocol.  Returns an ArrayIterator so that the set works
   * with for...of, [...spread], and any Iterable<T> consumer — exactly the
   * same interface as LinkedList and the BST iterators.
   */
  [Symbol.iterator](): globalThis.Iterator<T> {
    return new ArrayIterator(this.items);
  }
}
