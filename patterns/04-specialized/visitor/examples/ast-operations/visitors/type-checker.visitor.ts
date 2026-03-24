/**
 * TypeCheckerVisitor — ConcreteVisitor
 *
 * Infers the type of an expression statically, without evaluating it.
 *
 * Simplified type system:
 *   NumberLiteral                 → 'number'
 *   Variable (declared)           → 'number'
 *   Variable (undeclared)         → 'unknown'
 *   BinaryExpression (both sides 'number') → 'number', else 'unknown'
 *   IfExpression (all 'number')   → 'number', else 'unknown'
 *
 * Key insight: type checking is added as a new Visitor class — zero changes
 * to any ASTNode class required.
 */
export { TypeCheckerVisitor } from '../../../src/visitor.js';
