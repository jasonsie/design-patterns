/**
 * CollectVariablesVisitor — ConcreteVisitor
 *
 * Traverses the AST and collects the names of all referenced variables.
 * Returns a `Set<string>` so duplicates are automatically deduplicated.
 *
 * Use cases:
 *   - Dependency analysis: which variables does an expression require?
 *   - Pre-flight validation: ensure all referenced vars are declared
 *     before attempting evaluation.
 *
 * Again demonstrates the Visitor trade-off: adding this operation required
 * creating a single new class — no AST node modifications at all.
 */
export { CollectVariablesVisitor } from '../../../src/visitor.js';
