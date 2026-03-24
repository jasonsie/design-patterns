/**
 * Iterators barrel — re-exports every ConcreteIterator used in this example.
 *
 * Consumers import from here rather than from individual files so that adding
 * or renaming an iterator is a single-file change.
 */
export { ArrayIterator } from './array.iterator.js';
export { LinkedListIterator } from './linked-list.iterator.js';
export { InOrderIterator, inOrderTraversal, preOrderTraversal } from './tree.iterator.js';
export { ReverseIterator } from './reverse.iterator.js';
