/**
 * Visitors — barrel export
 *
 * All ConcreteVisitor classes for the AST Operations example.
 * Each visitor implements ASTVisitor<R> with a different return type R,
 * demonstrating how new operations can be added without modifying the
 * ASTNode element classes.
 *
 *   PrettyPrintVisitor       R = string
 *   EvalVisitor              R = number
 *   TypeCheckerVisitor       R = 'number' | 'unknown'
 *   CollectVariablesVisitor  R = Set<string>
 *   ConstantFoldingVisitor   R = ASTNode  (compile-time optimization)
 */
export { PrettyPrintVisitor } from './pretty-print.visitor.js';
export { EvalVisitor } from './eval.visitor.js';
export { TypeCheckerVisitor } from './type-checker.visitor.js';
export { CollectVariablesVisitor } from './collect-variables.visitor.js';
export { ConstantFoldingVisitor } from './constant-folding.visitor.js';
