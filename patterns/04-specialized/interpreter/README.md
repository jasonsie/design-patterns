# Interpreter

## Design Scenario (設計情境)

> **EN**: Your project management tool needs a search DSL so users can type queries like `status:open AND priority:high OR assignee:me`. The query must support boolean operators (AND, OR, NOT) and parentheses for grouping. How do you parse an arbitrary query string and evaluate it against a dataset?
> **中文**: 你的專案管理工具需要一個搜尋 DSL，讓使用者輸入查詢，如 `status:open AND priority:high OR assignee:me`。查詢必須支援布林運算子（AND、OR、NOT）和括號分組。你如何解析任意查詢字串並對資料集進行求值？

---

## [R] Requirements Exploration

### Core Problem

Hard-coded filter objects (`{ status: 'open', priority: 'high' }`) can only express the AND of equality checks — no OR, no NOT, no grouping. The moment a user wants "high priority OR assigned to me," the filter object model breaks down: you'd need to enumerate every possible boolean combination, leading to combinatorial explosion.

The Interpreter pattern addresses this by mapping the grammar of the language directly to a class hierarchy: each grammar rule becomes an `Expression` class. `AND` → `AndExpression`, `OR` → `OrExpression`, `NOT` → `NotExpression`, `field:value` → `FieldExpression`. Parsing builds a tree of these objects; evaluation traverses the tree recursively. Adding a new operator (e.g., `NEAR`, `WITHIN:5days`, `~regex`) means adding a new class — no rewrites of existing code.

### When to Use This Pattern
- You need to evaluate sentences in a language whose grammar can be represented as a tree of simple rules
- The grammar is simple and stable — a small number of rules that compose
- The language is used often enough to justify building a parser (rather than an ad-hoc API)
- Efficiency is not a primary concern — the interpreter traverses the tree on every evaluation
- You want to add new operations or operators to the language without modifying existing grammar rule classes

### When NOT to Use It
- The grammar is large or complex — use a proper parser generator (ANTLR, PEG.js, chevrotain) instead
- Performance is critical — interpreted tree-walking is much slower than compiled or VM-based approaches
- The grammar changes frequently — each change touches multiple classes (all the nonterminals that reference the changed rule)
- A simple regex or JSON schema would suffice — Interpreter adds class hierarchy overhead for trivial cases
- You only need to evaluate once without reuse — the OOP tree is heavier than a recursive function

---

## [A] Architecture

### Classification
- **Category**: Behavioral
- **Scope**: Class (uses inheritance — each grammar rule is a subclass of AbstractExpression)
- **Core principle**: Map each grammar rule to a class; build a composite tree; evaluate by traversing the tree recursively

### Structure

```
┌──────────────────────────────────────────────────┐
│              <<interface>>                       │
│                Expression                        │
│──────────────────────────────────────────────────│
│ + interpret(ctx: SearchContext): boolean          │
│ + toString(): string                             │
└──────────┬───────────────────────────────────────┘
           △ implements
    ┌──────┴────────────────────────────────┐
    │                   │                  │
    ▼                   ▼                  ▼
FieldExpression    AndExpression     OrExpression
(Terminal)         (Nonterminal)     (Nonterminal)
field: string      left: Expression  left: Expression
value: string      right: Expression right: Expression
                                         │
                                         │ also
                                         ▼
                                   NotExpression
                                   (Nonterminal)
                                   inner: Expression


┌────────────────────────────────────────────────┐
│               QueryParser                      │
│────────────────────────────────────────────────│
│ - tokens: string[]                             │
│ - pos: number                                  │
│────────────────────────────────────────────────│
│ + parse(query: string): Expression             │
│ - parseOrExpr(): Expression                    │
│ - parseAndExpr(): Expression                   │
│ - parseNotExpr(): Expression                   │
│ - parsePrimary(): Expression                   │
└────────────────────────────────────────────────┘
```

### Grammar Rules → Classes

```
Grammar                             Class
─────────────────────────────────────────────
field:value                         FieldExpression  (Terminal)
left AND right                      AndExpression    (Nonterminal)
left OR right                       OrExpression     (Nonterminal)
NOT expr                            NotExpression    (Nonterminal)
( expr )                            parsed inline, wrapped expression
```

### Participants
| Role | Description |
|------|-------------|
| `Expression` | AbstractExpression — `interpret(ctx): boolean`. Every grammar rule node implements this. |
| `FieldExpression` | TerminalExpression — leaves of the tree. Matches `field:value` against a context record. |
| `AndExpression` | NonterminalExpression — evaluates left && right. Short-circuit: right not evaluated if left is false. |
| `OrExpression` | NonterminalExpression — evaluates left \|\| right. Short-circuit: right not evaluated if left is true. |
| `NotExpression` | NonterminalExpression — evaluates !inner. |
| `SearchContext` | Context — the record being tested. Each field name matches a DSL field identifier. |
| `QueryParser` | Not a GoF participant, but essential: tokenizes input and builds the expression tree via recursive descent. |

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Context: the object being tested against queries
interface SearchContext {
  readonly status: string;
  readonly priority: string;
  readonly assignee: string;
  readonly type: string;
  readonly tags: readonly string[];
}

// AbstractExpression
interface Expression {
  interpret(context: SearchContext): boolean;
  toString(): string;
}

// TerminalExpression — matches field:value
class FieldExpression implements Expression {
  constructor(readonly field: string, readonly value: string) {}
  interpret(ctx: SearchContext): boolean {
    const v = (ctx as any)[this.field];
    if (Array.isArray(v)) return v.includes(this.value);   // tags
    return typeof v === 'string' && v === this.value;
  }
}

// NonterminalExpression — composes two expressions
class AndExpression implements Expression {
  constructor(readonly left: Expression, readonly right: Expression) {}
  interpret(ctx: SearchContext): boolean {
    return this.left.interpret(ctx) && this.right.interpret(ctx);
  }
}
```

### Type Relationships

- `Expression` is the **abstract grammar rule** — every node in the tree
- `FieldExpression` is a **leaf node** (terminal) — no sub-expressions
- `AndExpression`, `OrExpression`, `NotExpression` are **interior nodes** (nonterminals) — hold references to child `Expression` objects
- `SearchContext` is the **context** — carried through all `interpret()` calls
- `QueryParser` is the **client** — constructs the expression tree from a string

---

## [I] Interface Definition

### Public API

```typescript
// Option 1: Use the parser for dynamic queries from user input
const parser = new QueryParser();
const expr = parser.parse('status:open AND (priority:high OR assignee:me)');

const matches = issues.filter(issue => expr.interpret(issue));

// Option 2: Build the tree manually (useful for programmatic queries)
const expr2 = new AndExpression(
  new FieldExpression('status', 'open'),
  new OrExpression(
    new FieldExpression('priority', 'high'),
    new FieldExpression('assignee', 'me'),
  ),
);

// Option 3: Functional variant — get a plain predicate function
const isUrgent = parseQuery('priority:critical OR priority:high');
const urgentIssues = issues.filter(isUrgent);

// Option 4: search() convenience function
const results = search(issues, 'status:open AND NOT type:chore');
```

### Extension Points

To add a new DSL operator (e.g., `NEAR` for proximity, `HAS` for existence):

```typescript
// 1. Add the new Expression class
class HasTagsExpression implements Expression {
  constructor(private readonly tags: string[]) {}
  interpret(ctx: SearchContext): boolean {
    return this.tags.every(tag => ctx.tags.includes(tag));
  }
  toString(): string { return `HAS(${this.tags.join(',')})`; }
}

// 2. Extend the parser to recognize the new syntax
// In parsePrimary(): if token starts with 'HAS(', parse it
```

Existing `FieldExpression`, `AndExpression`, `OrExpression`, `NotExpression` — **untouched**.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Interpreter, pp. 243–255):

1. **Easy to change and extend the grammar.** Because each grammar rule is a class, you can change a rule's behavior by subclassing or replacing the class. New expressions can be added without modifying existing ones.
2. **Easy to implement the grammar.** Classes implementing nodes in an abstract syntax tree are similar to write — each just delegates to its children. The recursive structure of the grammar maps directly to the recursive structure of the class hierarchy.
3. **Complex grammars are hard to maintain.** At least one class per grammar rule. For languages with many rules (e.g., full SQL, JavaScript), the class hierarchy becomes unwieldy. Parser generators (ANTLR, PEG.js) handle this scale better.
4. **Adding new ways to interpret expressions is easy.** You can implement a new traversal (optimization, serialization, query plan visualization) without changing the expression classes. The Visitor pattern can layer new operations on top of the Interpreter tree.
5. **Not efficient.** Tree-walking interpretation is inherently slower than a compiled bytecode VM. Each `interpret()` call is a virtual dispatch. For high-frequency search (millions of records/second), consider compiling the expression to a function or bytecode.

### TypeScript-Specific Considerations

- **`interface Expression` vs abstract class**: The interface approach allows `FieldExpression`, `AndExpression`, etc. to implement the contract without inheriting shared behavior. Since each concrete class is self-contained, the interface is sufficient and more composable.
- **Discriminated union alternative for small grammars**: For a grammar with 3-5 terminal types, a discriminated union + `switch` is a valid alternative to full class hierarchies. The functional `parseQuery` variant demonstrates this — it composes the tree as closures rather than objects.
- **Short-circuit evaluation**: `AndExpression` uses `&&` (not bitwise `&`), so the right side is not evaluated when the left is false. This is semantically correct and a performance optimization for expensive sub-expressions.
- **Recursive descent parser**: The `QueryParser` uses recursive descent — one method per grammar rule. This is the idiomatic approach for hand-written parsers of simple grammars. Precedence is encoded in the call hierarchy: `parseOrExpr` calls `parseAndExpr`, which calls `parseNotExpr`, which calls `parsePrimary` — higher precedence = deeper in the call stack.

### Real-World Usage in the Wild

- **GitHub / GitLab search**: The search bar accepts DSL queries like `is:open is:issue label:bug author:me`. The server parses these into query trees and evaluates them against an index. `is:`, `label:`, `author:` are FieldExpressions; space between terms is implicit AND.
- **Elasticsearch Query DSL**: Elasticsearch's JSON query language (`{ "bool": { "must": [...], "should": [...], "must_not": [...] } }`) is a direct implementation of the Interpreter pattern in JSON form. `must` = AND, `should` = OR, `must_not` = NOT. The JSON is parsed into an internal query tree and executed by the search engine.
- **SQL `WHERE` clauses**: SQL WHERE parsing builds an expression tree of comparisons, ANDs, ORs, and NOTs. Every database engine implements an Interpreter (or compiles it to a query plan) over this tree.
- **Regular expressions**: A regex engine parses the regex string into a finite automaton or NFA, then interprets it against the input string. The NFA states and transitions are the Expression tree.
- **Spreadsheet formulas**: Excel/Google Sheets formulas are parsed into expression trees: `IF(A1>0, A1, -A1)` → `IfExpression(BinaryExpression(A1, >, 0), Variable(A1), UnaryExpression(-, A1))`. The formula engine is an Interpreter.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Foundation | Interpreter uses Composite to build the expression tree. Nonterminal expressions (AND, OR) are composite nodes; terminal expressions (FieldExpression) are leaf nodes. |
| Visitor | Complement | Visitor can add operations to the expression tree without modifying expression classes. Use Visitor to add optimization, serialization, or query planning to an Interpreter tree. |
| Flyweight | Optimization | When many terminal expressions share the same field:value pair (e.g., `status:open` appears in 1000 queries), Flyweight can share a single `FieldExpression` instance across all of them. |
| Iterator | Complement | To evaluate an expression against a large collection, combine Iterator (to traverse records) with Interpreter (to test each record). The `search()` function does exactly this. |
| Strategy | Alternative | For a small, fixed set of filter combinations, a Strategy (swap the filter function at runtime) is simpler. Interpreter wins when the combination space is open (user-defined boolean logic). |

### Key Design Insights

1. **Grammar rules map one-to-one to classes.** This is the mechanical heart of the pattern. A grammar with 5 rules has 5 classes. The tree structure of the grammar IS the class hierarchy.
2. **Terminal vs nonterminal is the key distinction.** Terminals (leaf nodes) check concrete conditions. Nonterminals (interior nodes) combine sub-expressions. The recursive `interpret()` call walks the tree.
3. **The context is passed through, not stored.** `SearchContext` is a parameter to `interpret()`, not stored in the expression object. This makes expressions stateless and safe to reuse across multiple evaluations — the same parsed expression can be evaluated against every record in the dataset.
4. **Common mistake — embedding the parser inside expression classes.** Parsing (string → tree) and interpretation (tree → result) are separate concerns. Keep them separate: `QueryParser` builds the tree; `Expression.interpret()` evaluates it. This allows you to build expression trees programmatically (in tests, in code) without going through the string parser.
