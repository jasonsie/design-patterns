/**
 * ASTProcessorService
 *
 * Orchestrates Visitor operations over an AST.
 * Provides a unified interface for the most common operations —
 * evaluate, format, type-check, collect variables, and optimize —
 * without coupling the caller to individual Visitor classes.
 */

import type { ASTNode, InferredType } from '../types/index.js';
import {
  EvalVisitor,
  PrettyPrintVisitor,
  TypeCheckerVisitor,
  CollectVariablesVisitor,
  ConstantFoldingVisitor,
} from '../visitors/index.js';

export class ASTProcessorService {
  /**
   * Evaluate the AST against a variable context.
   * Throws ReferenceError for undeclared variables, EvalError for /0.
   */
  evaluate(node: ASTNode, context: Record<string, number> = {}): number {
    return node.accept(new EvalVisitor(context));
  }

  /**
   * Render the AST as a human-readable infix string with parentheses.
   */
  format(node: ASTNode): string {
    return node.accept(new PrettyPrintVisitor());
  }

  /**
   * Infer the type of the expression given a set of declared variable names.
   * Returns "number" when all variables are declared, "unknown" otherwise.
   */
  typeCheck(node: ASTNode, declared: Set<string> = new Set()): InferredType {
    return node.accept(new TypeCheckerVisitor(declared));
  }

  /**
   * Return the set of all variable names referenced by the AST.
   */
  collectVariables(node: ASTNode): Set<string> {
    return node.accept(new CollectVariablesVisitor());
  }

  /**
   * Apply constant folding: replace sub-trees of all-literal operands
   * with their pre-computed values.  Returns a new (possibly smaller) AST.
   */
  foldConstants(node: ASTNode): ASTNode {
    return node.accept(new ConstantFoldingVisitor());
  }
}
