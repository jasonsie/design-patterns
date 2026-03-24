/**
 * LinkedListIterator — ConcreteIterator over the LinkedList aggregate.
 *
 * Traverses a singly-linked list by following internal `.next` pointers.
 * Client code never sees the node structure — only the Iterator<T> interface.
 *
 * Re-exported from src so the example folder has a single source of truth.
 */
export { LinkedListIterator } from '../../../src/iterator.js';
