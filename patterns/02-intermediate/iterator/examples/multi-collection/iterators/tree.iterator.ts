/**
 * InOrderIterator — ConcreteIterator for binary tree in-order traversal.
 *
 * Uses an explicit stack to traverse left → root → right without recursion,
 * making it resumable: each call to next() yields exactly one element.
 * Client code using for...of cannot tell whether it is traversing an array,
 * a linked list, or a binary tree.
 *
 * Also exports the generator-based traversals (inOrderTraversal,
 * preOrderTraversal) which demonstrate the functional variant of the pattern.
 *
 * Re-exported from src so the example folder has a single source of truth.
 */
export {
  InOrderIterator,
  inOrderTraversal,
  preOrderTraversal,
} from '../../../src/iterator.js';
