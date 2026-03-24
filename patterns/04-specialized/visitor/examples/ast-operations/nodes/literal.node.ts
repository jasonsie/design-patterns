/**
 * NumberLiteral — ConcreteElement
 *
 * Re-exports the NumberLiteral class from the core implementation.
 * In the Visitor pattern, ConcreteElement classes implement `accept(visitor)`,
 * which calls the corresponding `visitXxx` method on the visitor — enabling
 * double dispatch without any `instanceof` checks in the visitor code.
 */
export { NumberLiteral } from '../../../src/visitor.js';
