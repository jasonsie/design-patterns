/**
 * AST Builder Utilities
 *
 * Convenience factory functions for constructing AST nodes with less
 * boilerplate than the raw constructors. Each function mirrors the shape
 * of the corresponding ConcreteElement but reads more naturally in demos.
 *
 * These helpers are purely additive — they do not modify any ASTNode class.
 */

import { NumberLiteral, BinaryExpression, Variable, IfExpression } from '../nodes/index.js';
import type { ASTNode, BinaryOperator } from '../types/index.js';

/** Create a numeric literal node, e.g. `num(42)` or `num(0.3)` */
export function num(value: number): NumberLiteral {
  return new NumberLiteral(value);
}

/** Create a variable reference node, e.g. `varRef('x')` */
export function varRef(name: string): Variable {
  return new Variable(name);
}

/**
 * Create a binary expression node.
 *
 * Example: `bin(varRef('x'), '+', num(2))` → `(x + 2)`
 */
export function bin(
  left: ASTNode,
  operator: BinaryOperator,
  right: ASTNode,
): BinaryExpression {
  return new BinaryExpression(left, operator, right);
}

/**
 * Create an if-expression node.
 *
 * Example: `ifExpr(varRef('x'), varRef('x'), bin(num(0), '-', varRef('x')))`
 *          → `if(x, x, (0 - x))`  (absolute value)
 */
export function ifExpr(
  condition: ASTNode,
  consequent: ASTNode,
  alternate: ASTNode,
): IfExpression {
  return new IfExpression(condition, consequent, alternate);
}
