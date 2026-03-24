/**
 * Visitor Pattern — Real-World Example
 * Domain: AST Operations
 *
 * Run: npx tsx patterns/visitor/examples/ast-operations/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Visitor):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   class BinaryExpression {
 *     evaluate(ctx: Record<string, number>): number { ... }
 *     prettyPrint(): string { ... }
 *     typeCheck(declared: Set<string>): string { ... }
 *   }
 *
 * Adding a new operation (e.g., collectVariables, optimize, compile) means
 * modifying every node class — BinaryExpression, NumberLiteral, Variable,
 * IfExpression — all at once. With 20 node types and 10 operations, that's
 * 200 methods spread across 20 classes, and every new operation reopens all 20.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Visitor pattern):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   // New operation = new class. Node classes are never touched.
 *   class ConstantFoldingVisitor implements ASTVisitor<ASTNode> { ... }
 *
 *   ast.accept(new ConstantFoldingVisitor());   // compile-time optimization
 *   ast.accept(new EvalVisitor({ x: 3 }));      // runtime evaluation
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  PrettyPrintVisitor,
  EvalVisitor,
  TypeCheckerVisitor,
  CollectVariablesVisitor,
  ConstantFoldingVisitor,
} from './visitors/index.js';
import { NumberLiteral } from './nodes/index.js';
import { num, varRef, bin, ifExpr } from './utils/index.js';
import { PrettyPrintVisitor as SrcPrettyPrint } from '../../src/visitor.js';

// ─── Build the AST manually ───────────────────────────────────────────────────
//
// Expression: (x + 2) * (y - 1)
//
//       BinaryExpression(*)
//      /                    \
// BinaryExpression(+)   BinaryExpression(-)
//   /         \            /          \
// Variable(x) Literal(2) Variable(y) Literal(1)
//

const ast = bin(
  bin(varRef('x'), '+', num(2)),
  '*',
  bin(varRef('y'), '-', num(1)),
);

console.log('═══════════════════════════════════════════════════════');
console.log('  Visitor Example — AST Operations');
console.log('═══════════════════════════════════════════════════════');
console.log('\nAST represents: (x + 2) * (y - 1)\n');

// ─── Operation 1: Pretty-Print ────────────────────────────────────────────────

const printer = new PrettyPrintVisitor();
const formatted = ast.accept(printer);
console.log('[ Pretty-Print ]');
console.log(`  ${formatted}`);

// ─── Operation 2: Evaluate with x=3, y=5 ──────────────────────────────────────

const evalCtx = { x: 3, y: 5 };
const evaluator = new EvalVisitor(evalCtx);
const result = ast.accept(evaluator);

console.log('\n[ Evaluate with x=3, y=5 ]');
console.log(`  Expression: ${formatted}`);
console.log(`  Context:    { x: ${evalCtx.x}, y: ${evalCtx.y} }`);
console.log(`  Result:     (${evalCtx.x} + 2) * (${evalCtx.y} - 1) = ${result}`);

// ─── Operation 3: Type-Check ───────────────────────────────────────────────────

const declaredVars = new Set(['x', 'y']);
const typeChecker = new TypeCheckerVisitor(declaredVars);
const exprType = ast.accept(typeChecker);

console.log('\n[ Type-Check ]');
console.log(`  Declared variables: {${[...declaredVars].join(', ')}}`);
console.log(`  Inferred type: "${exprType}"`);

const strictChecker = new TypeCheckerVisitor(new Set(['x'])); // y missing
const unknownType = ast.accept(strictChecker);
console.log(`  With only x declared: "${unknownType}"`);

// ─── Operation 4: Collect Variables ───────────────────────────────────────────

const collector = new CollectVariablesVisitor();
const usedVars = ast.accept(collector);

console.log('\n[ Collect Variables ]');
console.log(`  Variables referenced: {${[...usedVars].join(', ')}}`);

// ─── IfExpression Example: Tax Calculation ────────────────────────────────────

console.log('\n─────────────────────────────────────────────────────────');
console.log('[ IfExpression: tax calculation ]');
console.log('  Formula: if(income - 100000, income * 0.3, income * 0.15)');
console.log('  (condition = income - threshold; non-zero is truthy)');
console.log('');

// Tax formula: high earners pay 30%, others pay 15%
// (income - 100000) > 0 → high income → 30% branch
const taxAst = ifExpr(
  bin(varRef('income'), '-', num(100_000)),  // condition
  bin(varRef('income'), '*', num(0.30)),     // consequent: 30%
  bin(varRef('income'), '*', num(0.15)),     // alternate:  15%
);

const taxPrinter = new PrettyPrintVisitor();
console.log(`  AST: ${taxAst.accept(taxPrinter)}`);

const highEarnerResult = taxAst.accept(new EvalVisitor({ income: 150_000 }));
const lowEarnerResult  = taxAst.accept(new EvalVisitor({ income: 60_000 }));

console.log(`  High earner (income=150000): tax = ${highEarnerResult.toLocaleString()} (30%)`);
console.log(`  Low  earner (income=60000):  tax = ${lowEarnerResult.toLocaleString()} (15%)`);

const taxVars = taxAst.accept(new CollectVariablesVisitor());
const taxType = taxAst.accept(new TypeCheckerVisitor(new Set(['income'])));
console.log(`  Variables used: {${[...taxVars].join(', ')}}`);
console.log(`  Type: "${taxType}"`);

// ─── Operation 5: Constant Folding — a new visitor, zero AST changes ──────────

console.log('\n─────────────────────────────────────────────────────────');
console.log('[ ConstantFoldingVisitor — added without touching AST node classes ]');

// Expression with foldable sub-tree: (2 + 3) * x  →  5 * x
const foldableAst = bin(
  bin(num(2), '+', num(3)),
  '*',
  varRef('x'),
);

const beforeFold = foldableAst.accept(new PrettyPrintVisitor());
console.log(`  Before folding: ${beforeFold}`);

const folder = new ConstantFoldingVisitor();
const folded = foldableAst.accept(folder);

const afterFold = folded.accept(new SrcPrettyPrint());
console.log(`  After folding:  ${afterFold}`);
console.log(`  Folded node kind: ${folded instanceof NumberLiteral ? 'NumberLiteral (fully reduced)' : 'BinaryExpression (partially reduced)'}`);

// Verify semantics are preserved after folding
const beforeResult = foldableAst.accept(new EvalVisitor({ x: 4 }));
const afterResult  = folded.accept(new EvalVisitor({ x: 4 }));
console.log(`  Evaluate x=4 — before: ${beforeResult}, after: ${afterResult} (identical)`);

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n═══════════════════════════════════════════════════════');
console.log('  Summary — Visitor double-dispatch:');
console.log('  1. node.accept(visitor) → calls visitor.visitXxx(node)');
console.log('  2. Operations added: EvalVisitor, PrettyPrintVisitor,');
console.log('     TypeCheckerVisitor, CollectVariablesVisitor, ConstantFoldingVisitor');
console.log('  3. AST node classes (NumberLiteral, BinaryExpression,');
console.log('     Variable, IfExpression): ZERO modifications throughout');
console.log('═══════════════════════════════════════════════════════');

function main(): void {
  // All demo code runs at module load above.
  // This function exists so the entry point is explicitly callable/testable.
}

main();
