/**
 * Visitor Pattern — AST Operations
 *
 * Intent (GoF): Represent an operation to be performed on the elements of an
 * object structure. Visitor lets you define a new operation without changing
 * the classes of the elements on which it operates.
 *
 * Participants:
 *   - ASTNode           : the Element interface (accept(visitor))
 *   - NumberLiteral,
 *     BinaryExpression,
 *     Variable,
 *     IfExpression      : ConcreteElement classes
 *   - ASTVisitor        : the Visitor interface (visitXxx per node type)
 *   - EvalVisitor       : ConcreteVisitor — evaluates the AST to a number
 *   - PrettyPrintVisitor: ConcreteVisitor — formats the AST as a string
 *   - TypeCheckerVisitor: ConcreteVisitor — infers the type of the expression
 */

// ─── AST Node types (discriminant) ───────────────────────────────────────────

export type NodeKind =
  | 'NumberLiteral'
  | 'BinaryExpression'
  | 'Variable'
  | 'IfExpression';

export type BinaryOperator = '+' | '-' | '*' | '/';

// ─── Element interface ────────────────────────────────────────────────────────

/**
 * ASTNode — the Element interface.
 *
 * Every AST node must implement `accept(visitor)`, which calls back the
 * correct `visitXxx` method on the visitor. This is the double dispatch:
 *
 *   1st dispatch: which `accept()` method is called  → depends on node type
 *   2nd dispatch: which `visitXxx()` is called inside → depends on visitor type
 *
 * Without double dispatch you'd need `if (node instanceof NumberLiteral)` chains
 * in every operation. With Visitor, the node routes itself to the right handler.
 */
export interface ASTNode {
  readonly kind: NodeKind;
  /** Double-dispatch entry point — routes to the correct visitor method */
  accept<R>(visitor: ASTVisitor<R>): R;
}

// ─── ConcreteElement 1: NumberLiteral ────────────────────────────────────────

/**
 * NumberLiteral — ConcreteElement.
 * Represents a literal numeric value in the expression, e.g. `42` or `3.14`.
 */
export class NumberLiteral implements ASTNode {
  readonly kind = 'NumberLiteral' as const;

  constructor(
    /** The numeric value of this literal */
    public readonly value: number,
  ) {}

  accept<R>(visitor: ASTVisitor<R>): R {
    return visitor.visitNumber(this);
  }
}

// ─── ConcreteElement 2: BinaryExpression ─────────────────────────────────────

/**
 * BinaryExpression — ConcreteElement.
 * Represents a binary operation: left <op> right.
 * e.g. `(x + 2)`, `(a * b)`, `(total - discount)`
 */
export class BinaryExpression implements ASTNode {
  readonly kind = 'BinaryExpression' as const;

  constructor(
    /** Left operand — any ASTNode */
    public readonly left: ASTNode,
    /** Arithmetic operator */
    public readonly operator: BinaryOperator,
    /** Right operand — any ASTNode */
    public readonly right: ASTNode,
  ) {}

  accept<R>(visitor: ASTVisitor<R>): R {
    return visitor.visitBinary(this);
  }
}

// ─── ConcreteElement 3: Variable ─────────────────────────────────────────────

/**
 * Variable — ConcreteElement.
 * Represents a named variable whose value is looked up in a context at eval time.
 * e.g. `x`, `total`, `discount`
 */
export class Variable implements ASTNode {
  readonly kind = 'Variable' as const;

  constructor(
    /** The variable name — used as key for context lookup */
    public readonly name: string,
  ) {}

  accept<R>(visitor: ASTVisitor<R>): R {
    return visitor.visitVariable(this);
  }
}

// ─── ConcreteElement 4: IfExpression ─────────────────────────────────────────

/**
 * IfExpression — ConcreteElement.
 * Represents a ternary-style conditional: if condition != 0 then consequent else alternate.
 * e.g. `if(x > 0, x, -x)` — absolute value
 *
 * In this simplified AST the condition is any expression; truthy means != 0.
 */
export class IfExpression implements ASTNode {
  readonly kind = 'IfExpression' as const;

  constructor(
    /** Condition — evaluated first; non-zero means true */
    public readonly condition: ASTNode,
    /** Evaluated when condition != 0 */
    public readonly consequent: ASTNode,
    /** Evaluated when condition == 0 */
    public readonly alternate: ASTNode,
  ) {}

  accept<R>(visitor: ASTVisitor<R>): R {
    return visitor.visitIf(this);
  }
}

// ─── Visitor interface ────────────────────────────────────────────────────────

/**
 * ASTVisitor<R> — the Visitor interface.
 *
 * One method per ConcreteElement type. The return type `R` is generic:
 * - EvalVisitor: R = number
 * - PrettyPrintVisitor: R = string
 * - TypeCheckerVisitor: R = 'number' | 'unknown'
 *
 * Adding a new operation on the AST = adding a new class implementing ASTVisitor.
 * Adding a new node type = adding a visitXxx method to every existing visitor
 * (the trade-off acknowledged by GoF).
 */
export interface ASTVisitor<R = unknown> {
  visitNumber(node: NumberLiteral): R;
  visitBinary(node: BinaryExpression): R;
  visitVariable(node: Variable): R;
  visitIf(node: IfExpression): R;
}

// ─── ConcreteVisitor 1: EvalVisitor ──────────────────────────────────────────

/**
 * EvalVisitor — ConcreteVisitor.
 *
 * Evaluates an AST expression to a numeric result.
 * Variables are resolved from the provided context map.
 *
 * This is the classic "tree walk interpreter" — each visitor method
 * recursively calls `node.accept(this)` on child nodes.
 */
export class EvalVisitor implements ASTVisitor<number> {
  constructor(
    /** Variable bindings — name → number value */
    private readonly context: Readonly<Record<string, number>>,
  ) {}

  visitNumber(node: NumberLiteral): number {
    return node.value;
  }

  visitBinary(node: BinaryExpression): number {
    const left = node.left.accept(this);
    const right = node.right.accept(this);

    switch (node.operator) {
      case '+': return left + right;
      case '-': return left - right;
      case '*': return left * right;
      case '/':
        if (right === 0) throw new EvalError(`Division by zero in expression`);
        return left / right;
    }
  }

  visitVariable(node: Variable): number {
    if (!(node.name in this.context)) {
      throw new ReferenceError(`Undefined variable: "${node.name}"`);
    }
    return this.context[node.name];
  }

  visitIf(node: IfExpression): number {
    const condition = node.condition.accept(this);
    return condition !== 0
      ? node.consequent.accept(this)
      : node.alternate.accept(this);
  }
}

// ─── ConcreteVisitor 2: PrettyPrintVisitor ────────────────────────────────────

/**
 * PrettyPrintVisitor — ConcreteVisitor.
 *
 * Formats an AST as a human-readable infix string with parentheses.
 * Useful for debugging, logging, and displaying parsed expressions.
 *
 * NumberLiteral(42)           → "42"
 * Variable('x')               → "x"
 * BinaryExpression(x, +, 2)   → "(x + 2)"
 * IfExpression(x, a, b)       → "if(x, a, b)"
 */
export class PrettyPrintVisitor implements ASTVisitor<string> {
  visitNumber(node: NumberLiteral): string {
    // Format integers without decimal point; keep decimals for fractional values
    return Number.isInteger(node.value) ? String(node.value) : node.value.toFixed(2);
  }

  visitBinary(node: BinaryExpression): string {
    const left = node.left.accept(this);
    const right = node.right.accept(this);
    return `(${left} ${node.operator} ${right})`;
  }

  visitVariable(node: Variable): string {
    return node.name;
  }

  visitIf(node: IfExpression): string {
    const cond = node.condition.accept(this);
    const consequent = node.consequent.accept(this);
    const alternate = node.alternate.accept(this);
    return `if(${cond}, ${consequent}, ${alternate})`;
  }
}

// ─── ConcreteVisitor 3: TypeCheckerVisitor ────────────────────────────────────

/**
 * TypeCheckerVisitor — ConcreteVisitor.
 *
 * Infers the type of an expression statically.
 * In this simplified type system:
 * - NumberLiteral → 'number'
 * - Variable → 'number' if declared, 'unknown' if not in env
 * - BinaryExpression → 'number' if both operands are 'number', else 'unknown'
 * - IfExpression → 'number' if both branches are 'number', else 'unknown'
 *
 * The key: type-checking is added as a new Visitor without touching any node class.
 */
export type InferredType = 'number' | 'unknown';

export class TypeCheckerVisitor implements ASTVisitor<InferredType> {
  constructor(
    /** Declared variable names — variables not in this set are 'unknown' */
    private readonly declaredVars: ReadonlySet<string>,
  ) {}

  visitNumber(_node: NumberLiteral): InferredType {
    return 'number';
  }

  visitBinary(node: BinaryExpression): InferredType {
    const leftType = node.left.accept(this);
    const rightType = node.right.accept(this);
    return leftType === 'number' && rightType === 'number' ? 'number' : 'unknown';
  }

  visitVariable(node: Variable): InferredType {
    return this.declaredVars.has(node.name) ? 'number' : 'unknown';
  }

  visitIf(node: IfExpression): InferredType {
    const condType = node.condition.accept(this);
    const consequentType = node.consequent.accept(this);
    const alternateType = node.alternate.accept(this);
    // All three must be 'number' for the overall type to be 'number'
    return condType === 'number' && consequentType === 'number' && alternateType === 'number'
      ? 'number'
      : 'unknown';
  }
}

// ─── ConcreteVisitor 4: CollectVariablesVisitor ───────────────────────────────

/**
 * CollectVariablesVisitor — ConcreteVisitor.
 *
 * Traverses the AST and collects all variable names referenced.
 * Demonstrates adding yet another operation without touching AST node classes.
 * Useful for: dependency analysis, required-variable validation.
 */
export class CollectVariablesVisitor implements ASTVisitor<Set<string>> {
  visitNumber(_node: NumberLiteral): Set<string> {
    return new Set();
  }

  visitBinary(node: BinaryExpression): Set<string> {
    const left = node.left.accept(this);
    const right = node.right.accept(this);
    return new Set([...left, ...right]);
  }

  visitVariable(node: Variable): Set<string> {
    return new Set([node.name]);
  }

  visitIf(node: IfExpression): Set<string> {
    const cond = node.condition.accept(this);
    const consequent = node.consequent.accept(this);
    const alternate = node.alternate.accept(this);
    return new Set([...cond, ...consequent, ...alternate]);
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Visitor — using a discriminated union and switch statement.
 *
 * When the set of node types is small and closed, a pattern-matching switch
 * on `node.kind` achieves the same result as the OOP Visitor, with less
 * boilerplate. The function becomes the "visitor"; the switch dispatches
 * to the right handler.
 *
 * Trade-off: Adding a new operation is a new function (easy). Adding a new
 * node type requires updating every function (same trade-off as OOP Visitor).
 */

export type ASTNodeData =
  | { kind: 'NumberLiteral'; value: number }
  | { kind: 'BinaryExpression'; left: ASTNodeData; operator: BinaryOperator; right: ASTNodeData }
  | { kind: 'Variable'; name: string }
  | { kind: 'IfExpression'; condition: ASTNodeData; consequent: ASTNodeData; alternate: ASTNodeData };

/**
 * Functional evaluator — no classes, just a recursive switch.
 * The `ctx` parameter is passed through all recursive calls.
 */
export function evaluate(node: ASTNodeData, ctx: Record<string, number>): number {
  switch (node.kind) {
    case 'NumberLiteral':
      return node.value;

    case 'BinaryExpression': {
      const left = evaluate(node.left, ctx);
      const right = evaluate(node.right, ctx);
      switch (node.operator) {
        case '+': return left + right;
        case '-': return left - right;
        case '*': return left * right;
        case '/':
          if (right === 0) throw new EvalError('Division by zero');
          return left / right;
      }
      break;
    }

    case 'Variable':
      if (!(node.name in ctx)) throw new ReferenceError(`Undefined: "${node.name}"`);
      return ctx[node.name];

    case 'IfExpression':
      return evaluate(node.condition, ctx) !== 0
        ? evaluate(node.consequent, ctx)
        : evaluate(node.alternate, ctx);
  }
}

/** Functional pretty-printer */
export function prettyPrint(node: ASTNodeData): string {
  switch (node.kind) {
    case 'NumberLiteral':
      return String(node.value);
    case 'Variable':
      return node.name;
    case 'BinaryExpression':
      return `(${prettyPrint(node.left)} ${node.operator} ${prettyPrint(node.right)})`;
    case 'IfExpression':
      return `if(${prettyPrint(node.condition)}, ${prettyPrint(node.consequent)}, ${prettyPrint(node.alternate)})`;
  }
}

// ─── Demo ──────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Visitor Pattern Demo — AST Operations');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant ────────────────────────────────────────────────────────────

  // Build AST for: (x + 2) * (y - 1)
  const ast: ASTNode = new BinaryExpression(
    new BinaryExpression(
      new Variable('x'),
      '+',
      new NumberLiteral(2),
    ),
    '*',
    new BinaryExpression(
      new Variable('y'),
      '-',
      new NumberLiteral(1),
    ),
  );

  // Operation 1: Pretty-print — no mutations to AST nodes
  const printer = new PrettyPrintVisitor();
  console.log('\nAST pretty-print:', ast.accept(printer));

  // Operation 2: Evaluate with x=3, y=5 → (3+2)*(5-1) = 5*4 = 20
  const evaluator = new EvalVisitor({ x: 3, y: 5 });
  console.log('Evaluate (x=3, y=5):', ast.accept(evaluator));

  // Operation 3: Type-check — both variables declared → 'number'
  const typeChecker = new TypeCheckerVisitor(new Set(['x', 'y']));
  console.log('Type check (x,y declared):', ast.accept(typeChecker));

  // Type-check with undeclared variable → 'unknown'
  const strictTypeChecker = new TypeCheckerVisitor(new Set(['x'])); // y not declared
  console.log('Type check (only x declared):', ast.accept(strictTypeChecker));

  // Operation 4: Collect variables — new visitor, no AST changes
  const collector = new CollectVariablesVisitor();
  console.log('Variables used:', [...ast.accept(collector)]);

  // ── IfExpression demo ─────────────────────────────────────────────────────
  console.log('\n── IfExpression: absolute value of x ──────────────────');

  // AST for: if(x, x, -1 * x)  (simplified abs — assumes x != 0 check)
  // More accurately: if(x, x, 0 - x)
  const absAst: ASTNode = new IfExpression(
    new Variable('x'),                    // condition: x != 0?
    new Variable('x'),                     // consequent: return x
    new BinaryExpression(                  // alternate: 0 - x
      new NumberLiteral(0),
      '-',
      new Variable('x'),
    ),
  );

  const absPrinter = new PrettyPrintVisitor();
  console.log('if-expr pretty-print:', absAst.accept(absPrinter));

  const posEval = new EvalVisitor({ x: 5 });
  const negEval = new EvalVisitor({ x: -3 });
  console.log('abs(5)  =', absAst.accept(posEval));
  console.log('abs(-3) =', absAst.accept(negEval));

  // ── Functional Variant ────────────────────────────────────────────────────
  console.log('\n── Functional Variant ──────────────────────────────────');

  const fnAst: ASTNodeData = {
    kind: 'BinaryExpression',
    operator: '*',
    left: { kind: 'BinaryExpression', operator: '+', left: { kind: 'Variable', name: 'x' }, right: { kind: 'NumberLiteral', value: 2 } },
    right: { kind: 'BinaryExpression', operator: '-', left: { kind: 'Variable', name: 'y' }, right: { kind: 'NumberLiteral', value: 1 } },
  };

  console.log('Functional pretty-print:', prettyPrint(fnAst));
  console.log('Functional evaluate (x=3, y=5):', evaluate(fnAst, { x: 3, y: 5 }));

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: EvalVisitor, PrettyPrintVisitor,');
  console.log('  TypeCheckerVisitor, CollectVariablesVisitor were all');
  console.log('  added without touching NumberLiteral, BinaryExpression,');
  console.log('  Variable, or IfExpression classes.');
  console.log('═══════════════════════════════════════════════════════');
}

demo().catch(console.error);
