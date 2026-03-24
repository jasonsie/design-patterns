/**
 * IfExpression — ConcreteElement
 *
 * Re-exports the IfExpression class from the core implementation.
 * Represents a ternary-style conditional:
 *   if(condition != 0, consequent, alternate)
 *
 * Example: `if(income - 100000, income * 0.3, income * 0.15)`
 * Used for the tax-bracket calculation demo.
 */
export { IfExpression } from '../../../src/visitor.js';
