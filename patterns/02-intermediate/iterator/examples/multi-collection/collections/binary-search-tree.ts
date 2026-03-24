/**
 * TreeNode<T> — Aggregate node for a binary search tree.
 *
 * Exported so clients can build trees.  The tree structure is exposed at the
 * node level, but traversal order is fully encapsulated in InOrderIterator /
 * preOrderTraversal — clients choose their traversal strategy independently of
 * the data structure.
 *
 * Re-exported from src so the example folder has a single source of truth.
 */
export { TreeNode } from '../../../src/iterator.js';
