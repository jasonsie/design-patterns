/**
 * EvalVisitor — ConcreteVisitor
 *
 * Evaluates an AST expression to a numeric result.
 * Variables are resolved from the provided context map at evaluation time.
 *
 * This is the classic "tree-walk interpreter" — each visit method
 * recursively calls `node.accept(this)` on child nodes, propagating
 * the evaluation down the tree.
 */
export { EvalVisitor } from '../../../src/visitor.js';
