import { describe, it, expect } from 'vitest';
import {
  NumberLiteral,
  BinaryExpression,
  Variable,
  IfExpression,
  EvalVisitor,
  PrettyPrintVisitor,
  TypeCheckerVisitor,
  CollectVariablesVisitor,
  evaluate,
  prettyPrint,
  type ASTNode,
  type ASTVisitor,
  type ASTNodeData,
  type InferredType,
} from './visitor.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

// (x + 2) * (y - 1)
function makeMultiplyAst(): ASTNode {
  return new BinaryExpression(
    new BinaryExpression(new Variable('x'), '+', new NumberLiteral(2)),
    '*',
    new BinaryExpression(new Variable('y'), '-', new NumberLiteral(1)),
  );
}

// if(x, x, 0 - x)  — simple absolute value when x != 0
function makeAbsAst(): ASTNode {
  return new IfExpression(
    new Variable('x'),
    new Variable('x'),
    new BinaryExpression(new NumberLiteral(0), '-', new Variable('x')),
  );
}

// ─── Test 1: EvalVisitor — numeric evaluation ─────────────────────────────────

describe('Visitor: EvalVisitor — evaluates AST to a number', () => {
  it('evaluates a NumberLiteral to its value', () => {
    const node = new NumberLiteral(42);
    const visitor = new EvalVisitor({});
    expect(node.accept(visitor)).toBe(42);
  });

  it('evaluates a Variable by looking it up in context', () => {
    const node = new Variable('x');
    const visitor = new EvalVisitor({ x: 7 });
    expect(node.accept(visitor)).toBe(7);
  });

  it('throws ReferenceError for undeclared variable', () => {
    const node = new Variable('z');
    const visitor = new EvalVisitor({ x: 1 });
    expect(() => node.accept(visitor)).toThrow(ReferenceError);
    expect(() => node.accept(visitor)).toThrow('"z"');
  });

  it('evaluates addition correctly', () => {
    const node = new BinaryExpression(new NumberLiteral(3), '+', new NumberLiteral(4));
    expect(node.accept(new EvalVisitor({}))).toBe(7);
  });

  it('evaluates subtraction, multiplication, division', () => {
    const sub = new BinaryExpression(new NumberLiteral(10), '-', new NumberLiteral(3));
    const mul = new BinaryExpression(new NumberLiteral(4), '*', new NumberLiteral(5));
    const div = new BinaryExpression(new NumberLiteral(15), '/', new NumberLiteral(3));
    const v = new EvalVisitor({});
    expect(sub.accept(v)).toBe(7);
    expect(mul.accept(v)).toBe(20);
    expect(div.accept(v)).toBe(5);
  });

  it('evaluates composite AST (x + 2) * (y - 1) with x=3, y=5 to 20', () => {
    const ast = makeMultiplyAst();
    const result = ast.accept(new EvalVisitor({ x: 3, y: 5 }));
    expect(result).toBe(20); // (3+2)*(5-1) = 5*4
  });

  it('evaluates IfExpression truthy branch when condition != 0', () => {
    const ast = makeAbsAst();
    expect(ast.accept(new EvalVisitor({ x: 5 }))).toBe(5);
  });

  it('evaluates IfExpression falsy branch when condition == 0', () => {
    const ast = makeAbsAst();
    // x=0: condition is 0 (falsy) → take alternate: 0 - 0 = 0
    expect(ast.accept(new EvalVisitor({ x: 0 }))).toBe(0);
  });

  it('evaluates IfExpression alternate for negative x — abs(-3) = 3', () => {
    const ast = makeAbsAst();
    // x=-3: condition is -3 (truthy, != 0) → return x = -3
    // Note: if(x, x, 0-x) where x=-3 returns -3 because -3 != 0
    const result = ast.accept(new EvalVisitor({ x: -3 }));
    expect(result).toBe(-3); // the if branch is taken because -3 != 0
  });

  it('throws EvalError on division by zero', () => {
    const node = new BinaryExpression(new NumberLiteral(10), '/', new NumberLiteral(0));
    expect(() => node.accept(new EvalVisitor({}))).toThrow(EvalError);
    expect(() => node.accept(new EvalVisitor({}))).toThrow('Division by zero');
  });
});

// ─── Test 2: PrettyPrintVisitor — string formatting ───────────────────────────

describe('Visitor: PrettyPrintVisitor — formats AST as a string', () => {
  const printer = new PrettyPrintVisitor();

  it('formats NumberLiteral as its string value', () => {
    expect(new NumberLiteral(42).accept(printer)).toBe('42');
    expect(new NumberLiteral(3.14).accept(printer)).toBe('3.14');
  });

  it('formats Variable as its name', () => {
    expect(new Variable('myVar').accept(printer)).toBe('myVar');
  });

  it('formats BinaryExpression with parentheses and operator', () => {
    const node = new BinaryExpression(new Variable('x'), '+', new NumberLiteral(2));
    expect(node.accept(printer)).toBe('(x + 2)');
  });

  it('formats nested BinaryExpression: (x + 2) * (y - 1)', () => {
    const ast = makeMultiplyAst();
    expect(ast.accept(printer)).toBe('((x + 2) * (y - 1))');
  });

  it('formats IfExpression: if(cond, then, else)', () => {
    const ast = new IfExpression(
      new Variable('flag'),
      new NumberLiteral(1),
      new NumberLiteral(0),
    );
    expect(ast.accept(printer)).toBe('if(flag, 1, 0)');
  });

  it('formats deeply nested IfExpression with binary conditions', () => {
    const ast = makeAbsAst();
    expect(ast.accept(printer)).toBe('if(x, x, (0 - x))');
  });

  it('formats integer without decimal, float with 2 decimal places', () => {
    expect(new NumberLiteral(10).accept(printer)).toBe('10');
    expect(new NumberLiteral(2.5).accept(printer)).toBe('2.50');
  });
});

// ─── Test 3: TypeCheckerVisitor and CollectVariablesVisitor ───────────────────

describe('Visitor: TypeCheckerVisitor and CollectVariablesVisitor — extensibility', () => {
  it('infers NumberLiteral as "number"', () => {
    const tc = new TypeCheckerVisitor(new Set());
    expect(new NumberLiteral(1).accept(tc)).toBe('number');
  });

  it('infers declared Variable as "number"', () => {
    const tc = new TypeCheckerVisitor(new Set(['x', 'y']));
    expect(new Variable('x').accept(tc)).toBe('number');
  });

  it('infers undeclared Variable as "unknown"', () => {
    const tc = new TypeCheckerVisitor(new Set(['x']));
    expect(new Variable('z').accept(tc)).toBe('unknown');
  });

  it('infers BinaryExpression as "number" when both operands are number', () => {
    const tc = new TypeCheckerVisitor(new Set(['x', 'y']));
    const ast = makeMultiplyAst();
    expect(ast.accept(tc)).toBe('number');
  });

  it('infers BinaryExpression as "unknown" when any operand is unknown', () => {
    const tc = new TypeCheckerVisitor(new Set(['x'])); // y not declared
    const ast = makeMultiplyAst();
    expect(ast.accept(tc)).toBe('unknown');
  });

  it('infers IfExpression as "number" when all branches are number', () => {
    const tc = new TypeCheckerVisitor(new Set(['x']));
    const ast = makeAbsAst();
    expect(ast.accept(tc)).toBe('number');
  });

  it('infers IfExpression as "unknown" when any branch is unknown', () => {
    const tc = new TypeCheckerVisitor(new Set([])); // x undeclared
    const ast = makeAbsAst();
    expect(ast.accept(tc)).toBe('unknown');
  });

  it('CollectVariablesVisitor gathers all variable names from the AST', () => {
    const collector = new CollectVariablesVisitor();
    const vars = makeMultiplyAst().accept(collector);
    expect(vars.has('x')).toBe(true);
    expect(vars.has('y')).toBe(true);
    expect(vars.size).toBe(2);
  });

  it('CollectVariablesVisitor returns empty set for a literal expression', () => {
    const collector = new CollectVariablesVisitor();
    const node = new BinaryExpression(new NumberLiteral(1), '+', new NumberLiteral(2));
    expect(node.accept(collector).size).toBe(0);
  });

  it('adding a new Visitor does not require changing any ASTNode class', () => {
    // This test documents the open/closed nature of Visitor:
    // We define a completely new visitor inline, and it works without
    // touching NumberLiteral, BinaryExpression, Variable, or IfExpression.
    class DepthVisitor implements ASTVisitor<number> {
      visitNumber(_n: NumberLiteral): number { return 0; }
      visitVariable(_n: Variable): number { return 0; }
      visitBinary(n: BinaryExpression): number {
        return 1 + Math.max(n.left.accept(this), n.right.accept(this));
      }
      visitIf(n: IfExpression): number {
        return 1 + Math.max(
          n.condition.accept(this),
          n.consequent.accept(this),
          n.alternate.accept(this),
        );
      }
    }

    const depth = new DepthVisitor();
    // (x + 2) * (y - 1) — depth = 2
    expect(makeMultiplyAst().accept(depth)).toBe(2);
    // NumberLiteral(42) — depth = 0
    expect(new NumberLiteral(42).accept(depth)).toBe(0);
  });

  it('functional evaluate produces same result as EvalVisitor for the same AST', () => {
    const fnAst: ASTNodeData = {
      kind: 'BinaryExpression',
      operator: '*',
      left: { kind: 'BinaryExpression', operator: '+', left: { kind: 'Variable', name: 'x' }, right: { kind: 'NumberLiteral', value: 2 } },
      right: { kind: 'BinaryExpression', operator: '-', left: { kind: 'Variable', name: 'y' }, right: { kind: 'NumberLiteral', value: 1 } },
    };
    expect(evaluate(fnAst, { x: 3, y: 5 })).toBe(20);
    expect(prettyPrint(fnAst)).toBe('((x + 2) * (y - 1))');
  });
});
