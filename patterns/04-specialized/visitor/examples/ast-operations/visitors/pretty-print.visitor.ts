/**
 * PrettyPrintVisitor — ConcreteVisitor
 *
 * Formats an AST as a human-readable infix string with parentheses.
 * Useful for debugging, logging, and displaying parsed expressions.
 *
 * Examples:
 *   NumberLiteral(42)         → "42"
 *   Variable('x')             → "x"
 *   BinaryExpression(x, +, 2) → "(x + 2)"
 *   IfExpression(x, a, b)     → "if(x, a, b)"
 */
export { PrettyPrintVisitor } from '../../../src/visitor.js';
