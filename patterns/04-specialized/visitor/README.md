# Visitor

## Design Scenario (設計情境)

> **EN**: You have an AST with node types (NumberLiteral, BinaryExpression, Variable, IfExpression). You need multiple operations on it: evaluation, pretty-printing, type-checking, constant folding — and more operations will be added as the compiler grows. How do you add new operations without modifying the AST node classes every time?
> **中文**: 你有一個 AST，包含節點類型（NumberLiteral、BinaryExpression、Variable、IfExpression）。你需要對它執行多種操作：求值、格式化輸出、類型檢查、常數折疊——隨著編譯器的發展，還會添加更多操作。如何在不每次修改 AST 節點類別的情況下添加新操作？

---

## [R] Requirements Exploration

### Core Problem

A compiler or interpreter that has 20 AST node types and 10 operations faces an exponential maintenance problem if each operation lives inside the node classes: 200 methods spread across 20 files, and every new operation reopens all 20 classes simultaneously. This violates the Open/Closed Principle at scale.

The naive alternative — putting operations outside nodes using `instanceof` checks — is equally fragile: every new node type requires updating every operation's `if/else if` chain, and the compiler gives you no exhaustiveness guarantee.

The fundamental tension is in the *expression problem*: it's easy to add new types to a system (add a class) but hard to add new operations (modify every class), or vice versa. Visitor solves the "hard to add operations" side: you can add operations without touching the type hierarchy. The trade-off is that adding new node types requires updating every visitor — but in a compiler, node types are stable once defined, while operations proliferate.

### When to Use This Pattern
- You need many distinct, unrelated operations on a stable object structure (AST, file system tree, UI component tree)
- The structure's classes rarely change, but new operations are added frequently
- You want to keep related operation logic in one place (one class per operation) rather than scattered across all node classes
- You want to accumulate state across the whole traversal (the visitor carries state, not the nodes)
- The operations need to work on multiple unrelated classes without adding methods to them (e.g., cross-cutting concerns like serialization, metrics)

### When NOT to Use It
- New classes (node types) are added frequently — Visitor forces updating every visitor for each new type
- The object structure is simple with only a few types and one or two operations — Visitor adds unnecessary ceremony
- The class hierarchy is not stable or is owned by third-party code (you can't add `accept()`)
- The double-dispatch indirection makes the code hard to trace for your team

---

## [A] Architecture

### Classification
- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Double dispatch — `node.accept(visitor)` calls `visitor.visitXxx(node)`, routing control through both the node type and the visitor type, letting you define operations on a structure without modifying its elements

### Structure

```
                    ┌─────────────────────────────────────┐
                    │         <<interface>>               │
                    │           ASTVisitor<R>             │
                    │─────────────────────────────────────│
                    │ + visitNumber(n: NumberLiteral): R  │
                    │ + visitBinary(n: BinaryExpr): R     │
                    │ + visitVariable(n: Variable): R     │
                    │ + visitIf(n: IfExpression): R       │
                    └──────────────┬──────────────────────┘
                                   △ implements
              ┌────────────────────┼───────────────────────┐
              │                    │                        │
              ▼                    ▼                        ▼
        EvalVisitor        PrettyPrintVisitor     TypeCheckerVisitor
      (R = number)          (R = string)        (R = InferredType)

                    ┌─────────────────────────────────────┐
                    │         <<interface>>               │
                    │            ASTNode                  │
                    │─────────────────────────────────────│
                    │ + accept<R>(v: ASTVisitor<R>): R    │
                    └──────────────┬──────────────────────┘
                                   △ implements
       ┌──────────────┬────────────┴────────────┬──────────────────┐
       │              │                         │                  │
       ▼              ▼                         ▼                  ▼
NumberLiteral  BinaryExpression           Variable          IfExpression
value: number  left, op, right           name: string      cond, then, else
accept → v.visitNumber(this)   accept → v.visitBinary(this)    ...
```

### Double Dispatch Walkthrough

```
ast.accept(evalVisitor)
 │
 ├─ ast is BinaryExpression → calls evalVisitor.visitBinary(ast)
 │   ├─ ast.left.accept(evalVisitor)
 │   │   ├─ left is BinaryExpression(x + 2) → evalVisitor.visitBinary(...)
 │   │   │   ├─ Variable('x').accept(this) → evalVisitor.visitVariable(x) → ctx['x']
 │   │   │   └─ NumberLiteral(2).accept(this) → evalVisitor.visitNumber(2) → 2
 │   │   └─ returns 3 + 2 = 5
 │   └─ ast.right.accept(evalVisitor) → returns 5 - 1 = 4
 └─ returns 5 * 4 = 20
```

### Participants
| Role | Description |
|------|-------------|
| `ASTNode` | Element interface — declares `accept<R>(visitor: ASTVisitor<R>): R`. Each node routes to the correct visitor method. |
| `NumberLiteral`, `BinaryExpression`, `Variable`, `IfExpression` | ConcreteElement — each implements `accept()` by calling the corresponding `visitXxx(this)` on the visitor. |
| `ASTVisitor<R>` | Visitor interface — one method per ConcreteElement type. Generic on return type `R`. |
| `EvalVisitor` | ConcreteVisitor — evaluates the expression to `number`. Carries a context of variable bindings. |
| `PrettyPrintVisitor` | ConcreteVisitor — formats the expression as an infix string. |
| `TypeCheckerVisitor` | ConcreteVisitor — infers the type of the expression (`'number' | 'unknown'`). |
| `CollectVariablesVisitor` | ConcreteVisitor — collects all variable names referenced in the expression. |

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Element interface — the stable contract all nodes implement
interface ASTNode {
  readonly kind: NodeKind;
  accept<R>(visitor: ASTVisitor<R>): R;
}

// Visitor interface — one method per node type; generic return type R
interface ASTVisitor<R = unknown> {
  visitNumber(node: NumberLiteral): R;
  visitBinary(node: BinaryExpression): R;
  visitVariable(node: Variable): R;
  visitIf(node: IfExpression): R;
}

// ConcreteElement — routes to the right visitXxx
class BinaryExpression implements ASTNode {
  readonly kind = 'BinaryExpression';
  constructor(
    readonly left: ASTNode,
    readonly operator: BinaryOperator,
    readonly right: ASTNode,
  ) {}

  accept<R>(visitor: ASTVisitor<R>): R {
    return visitor.visitBinary(this); // the 2nd dispatch
  }
}
```

### Type Relationships

- `ASTNode` is the **element interface** — stable, rarely changes
- `ASTVisitor<R>` is the **operation interface** — one method per node type, return type is generic
- Concrete nodes (`NumberLiteral`, etc.) implement `ASTNode.accept()` by calling `visitor.visitXxx(this)`
- Concrete visitors (`EvalVisitor`, etc.) implement `ASTVisitor<R>` by providing the operation logic
- The **double dispatch** links node type to visitor method: `accept(v)` selects `visitBinary` because `this` is `BinaryExpression`

---

## [I] Interface Definition

### Public API

```typescript
// 1. Build the AST (manually or via a parser)
const ast: ASTNode = new BinaryExpression(
  new BinaryExpression(new Variable('x'), '+', new NumberLiteral(2)),
  '*',
  new BinaryExpression(new Variable('y'), '-', new NumberLiteral(1)),
);

// 2. Apply any operation via accept() — no conditional logic needed
const result = ast.accept(new EvalVisitor({ x: 3, y: 5 }));   // → 20
const pretty = ast.accept(new PrettyPrintVisitor());           // → "((x + 2) * (y - 1))"
const type   = ast.accept(new TypeCheckerVisitor(new Set(['x', 'y']))); // → "number"
const vars   = ast.accept(new CollectVariablesVisitor());      // → Set { "x", "y" }

// 3. Add a new operation — implement ASTVisitor, zero AST changes
class OptimizeVisitor implements ASTVisitor<ASTNode> {
  visitNumber(n: NumberLiteral): ASTNode { return n; }
  visitVariable(n: Variable): ASTNode { return n; }
  visitBinary(n: BinaryExpression): ASTNode {
    // constant folding: (2 + 3) → 5
    const l = n.left.accept(this);
    const r = n.right.accept(this);
    if (l instanceof NumberLiteral && r instanceof NumberLiteral) {
      return new NumberLiteral(/* compute result */);
    }
    return new BinaryExpression(l, n.operator, r);
  }
  visitIf(n: IfExpression): ASTNode { return n; }
}
const optimized = ast.accept(new OptimizeVisitor());
```

### Extension Points

To add a new AST node type (e.g., `FunctionCall`):

1. Add `FunctionCall implements ASTNode` with `accept(v) { return v.visitFunctionCall(this); }`
2. Add `visitFunctionCall(n: FunctionCall): R` to `ASTVisitor<R>`
3. Implement `visitFunctionCall` in every existing visitor (`EvalVisitor`, `PrettyPrintVisitor`, etc.)

The type system enforces this: TypeScript will produce a compile error in every visitor that's missing `visitFunctionCall`. The exhaustiveness is guaranteed.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Visitor, pp. 331–344):

1. **Visitor makes it easy to add new operations.** Simply add a new ConcreteVisitor. The existing node classes are untouched. This is the primary benefit.
2. **A visitor gathers related operations and separates unrelated ones.** EvalVisitor contains all evaluation logic. PrettyPrintVisitor contains all formatting logic. They don't pollute each other or the node classes.
3. **Adding new ConcreteElement classes is hard.** Each new node type requires adding a `visitXxx` method to every ConcreteVisitor. This is the fundamental trade-off — the "expression problem" flipped.
4. **Visiting across class hierarchies.** A visitor can visit objects that don't share a common class but all implement the Element interface. Unlike iterator (which assumes a homogeneous collection), visitor works on heterogeneous structures.
5. **Visitors can accumulate state.** An `EvalVisitor` carries a variable context. A `SymbolTableVisitor` could accumulate a symbol table as it traverses. Nodes don't need to carry the accumulated state.
6. **Breaking encapsulation.** Visitors often need access to internal state of ConcreteElement classes. This may require making private fields public (or using friend-like mechanisms). In TypeScript, `readonly` public fields mitigate this by allowing read access without mutation.

### TypeScript-Specific Considerations

- **Generic return type on ASTVisitor<R>**: Making the return type generic (`ASTVisitor<number>`, `ASTVisitor<string>`) avoids casts at call sites. The compiler infers the return type from the visitor instance.
- **Discriminated union alternative**: For a small, closed set of node types, TypeScript's discriminated union + switch is a valid alternative: `function evaluate(node: ASTNodeData, ctx): number { switch (node.kind) { ... } }`. The compiler checks exhaustiveness with `never`. This is the functional variant shown in the implementation.
- **The expression problem**: Visitor solves "easy to add operations, hard to add types." Discriminated unions solve "easy to add types, hard to add operations." Choose based on which dimension changes more often for your domain.
- **`never` exhaustiveness check**: In the functional variant, add `default: const _: never = node; throw new Error()` to ensure every node kind is handled. The type system will error if a new kind is added without updating the function.

### Real-World Usage in the Wild

- **TypeScript compiler (`tsc`)**: TypeScript's own compiler uses the Visitor pattern extensively. `ts.forEachChild`, `ts.visitEachChild`, and `ts.Transformer` are all visitor-based traversals over TypeScript's AST. Every language service feature (rename, find-all-references, refactoring) is a Visitor over the AST.
- **Babel / Acorn / Estree**: JavaScript AST transformers use the Visitor pattern. Babel's plugin API is `{ visitor: { FunctionDeclaration(path) { ... }, ImportDeclaration(path) { ... } } }` — your plugin is literally a Visitor object. Each key is a `visitXxx` method.
- **Java compiler (`javac`)**: Java's annotation processing API and the `javax.lang.model.element.ElementVisitor` interface are direct implementations of GoF Visitor over the Java AST.
- **LLVM IR**: LLVM's `InstVisitor<SubClass, RetTy>` template class is a textbook Visitor over LLVM IR instructions. Each optimization pass (dead code elimination, constant propagation) is a ConcreteVisitor.
- **ESLint rules**: ESLint rules are implemented as visitors: `module.exports = { create(context) { return { BinaryExpression(node) { ... }, Identifier(node) { ... } } } }`. The linter orchestrates traversal; your rule provides visit methods.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Often combined | Visitor is commonly used to traverse Composite structures (trees). The Composite defines the structure; the Visitor defines the operations on it. |
| Iterator | Alternative traversal | Iterator provides a way to visit each element sequentially. Visitor combines traversal with operation dispatch. For homogeneous collections, Iterator suffices. For heterogeneous structures needing type-specific behavior, Visitor wins. |
| Interpreter | Related | Interpreter defines a grammar and evaluates expressions. Visitor separates the evaluation from the grammar — an EvalVisitor over the same AST is the Interpreter. Often used together. |
| Strategy | Complement | Strategy swaps a single algorithm inside a context. Visitor applies different algorithms to each node in a structure. Combine them: use a Strategy to select which Visitor to run. |
| Command | Complement | Command encapsulates an operation as an object for undo/redo. Visitor separates an operation from an object structure. Both involve encapsulating operations as objects. |

### Key Design Insights

1. **`accept()` is the stable bridge.** Once nodes implement `accept()`, they never need to change for new operations. The pattern's longevity depends entirely on the stability of this interface.
2. **Double dispatch is the mechanism; separation of concerns is the benefit.** The mechanical trick (call `accept`, which calls `visitXxx`) achieves the design goal: operation logic lives in visitors, not in nodes.
3. **Visitor accumulates state across the tree.** Unlike a method on a node (which only sees `this`), a visitor can carry state that accumulates across all nodes visited. This makes it natural for tasks like symbol table construction, constant-folding optimization, and code generation.
4. **Common mistake — putting traversal inside node classes.** If `accept()` recursively visits children inside the node classes, you lose control over traversal order and can't stop mid-traversal. Better: the visitor controls traversal by deciding whether to call `child.accept(this)`.
