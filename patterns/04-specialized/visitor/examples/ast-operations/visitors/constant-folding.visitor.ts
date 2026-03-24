/**
 * ConstantFoldingVisitor — ConcreteVisitor
 *
 * A compile-time optimization pass that simplifies sub-expressions whose
 * operands are all numeric literals, replacing them with a single literal.
 *
 * Example:
 *   (2 + 3) * x  →  5 * x   (the (2+3) sub-tree is folded at compile time)
 *
 * This visitor was originally defined inline in example-01.ts to illustrate
 * that adding a new operation requires ZERO changes to existing ASTNode
 * classes. It has been promoted here as a proper ConcreteVisitor module.
 *
 * Pattern role: ConcreteVisitor — implements ASTVisitor<ASTNode>
 */

import {
  type ASTNode,
  type ASTVisitor,
  NumberLiteral,
  BinaryExpression,
  Variable,
  IfExpression,
  EvalVisitor,
} from '../../../src/visitor.js';

export class ConstantFoldingVisitor implements ASTVisitor<ASTNode> {
  visitNumber(node: NumberLiteral): ASTNode {
    return node; // already a constant — nothing to fold
  }

  visitVariable(node: Variable): ASTNode {
    return node; // variables can't be resolved statically
  }

  visitBinary(node: BinaryExpression): ASTNode {
    const foldedLeft = node.left.accept(this);
    const foldedRight = node.right.accept(this);

    // If both operands reduced to literals, evaluate at compile time
    if (foldedLeft instanceof NumberLiteral && foldedRight instanceof NumberLiteral) {
      const evalVisitor = new EvalVisitor({});
      const foldedNode = new BinaryExpression(foldedLeft, node.operator, foldedRight);
      const value = foldedNode.accept(evalVisitor);
      return new NumberLiteral(value);
    }

    return new BinaryExpression(foldedLeft, node.operator, foldedRight);
  }

  visitIf(node: IfExpression): ASTNode {
    const foldedCond = node.condition.accept(this);
    const foldedConsequent = node.consequent.accept(this);
    const foldedAlternate = node.alternate.accept(this);
    return new IfExpression(foldedCond, foldedConsequent, foldedAlternate);
  }
}
