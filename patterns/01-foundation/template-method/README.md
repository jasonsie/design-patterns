# Template Method

## Design Scenario (設計情境)

> **EN**: You're building a data import pipeline that supports CSV, JSON, and XML. The steps are always the same (validate → parse → transform → load → report) but parsing logic differs per format. How do you avoid duplicating the pipeline structure?
>
> **中文**: 你正在建立支援 CSV、JSON 和 XML 的資料匯入管道。步驟始終相同（驗證→解析→轉換→載入→報告），但每種格式的解析邏輯不同。你如何避免重複管道結構？

---

## [R] Requirements Exploration

### Core Problem

The data import pipeline has a rigid, invariant sequence: validate the raw input, parse it into a structured form, transform domain records, load them into the target system, and emit a report. This sequence must never change — skipping validation or reordering steps would cause data corruption. Yet parsing CSV is completely different from parsing JSON or XML: delimiters, encoding, error handling, and streaming strategies all differ per format.

Without this pattern, the naive solution is to copy the five-step pipeline into three separate classes or functions — one per format. When a bug is found in the "load" step, it must be fixed in three places. When a sixth step (e.g., "audit log") is added, it must be wired into three copies. The pipeline skeleton is duplicated, and the duplication is the bug factory.

The Template Method pattern solves this by putting the invariant pipeline skeleton in an abstract base class (`ImportPipeline`) and deferring only the format-specific `parse()` step to concrete subclasses (`CsvProcessor`, `JsonProcessor`, `XmlProcessor`). The abstract class calls the subclass — this is the Hollywood Principle.

### When to Use This Pattern

- You have an algorithm with a fixed sequence of steps, but some steps vary by subclass
- Multiple classes share identical structure but differ in a few specific operations
- You want to control the extension points available to subclasses ("hook" at defined points only)
- You're building a framework where the superclass defines the calling convention and subclasses fill in the blanks

### When NOT to Use It

- When the varying behavior is truly independent and can be swapped at runtime — use Strategy (composition) instead
- When there are only 2–3 lines that differ and an `if/switch` is clearer and simpler
- When you want to avoid deep inheritance chains — prefer composition for highly flexible systems
- When the "algorithm" has no fixed sequence and steps are all optional — a builder or pipeline DSL may be better

---

## [A] Architecture

### Classification

- **Category**: Behavioral
- **Scope**: Class (uses inheritance, resolved at compile time)
- **Core principle**: Inversion of Control — the parent class calls the child, not the other way around ("Hollywood Principle: Don't call us, we'll call you")

### Structure

```
       AbstractClass
       ─────────────────────────────────────────
       + templateMethod()   ← final/non-virtual
         calls:
           this.primitiveOperation1()   ← abstract (must override)
           this.primitiveOperation2()   ← abstract (must override)
           this.hookOperation()         ← optional hook (may override)
           concreteOperation()          ← fixed, defined here
                △
    ┌──────────┴──────────┐
    │                     │
ConcreteClass1      ConcreteClass2
────────────────    ────────────────
+ primitiveOperation1()  + primitiveOperation1()
+ primitiveOperation2()  + primitiveOperation2()
(optionally: hookOperation)
```

In the data-import-pipeline example:

```
       ImportPipeline  (AbstractClass)
       ──────────────────────────────────────────
       + run(raw): ImportResult       ← template method (the skeleton)
       # validate(raw): void          ← concrete (shared validation)
       # parse(raw): DataRecord[]     ← ABSTRACT (must override per format)
       # transform(records): DataRecord[]  ← hook (optional override)
       # load(records): void          ← concrete (shared load logic)
       # buildReport(stats): string   ← concrete (shared reporting)
                △
    ┌───────────┼───────────┐
    │           │           │
CsvProcessor JsonProcessor XmlProcessor
────────────  ────────────  ────────────
+ parse()     + parse()     + parse()
              + transform() (XmlProcessor overrides hook)
```

### Participants

| Role | Description |
|------|-------------|
| `AbstractClass` (`ImportPipeline`) | Defines the template method (`run()`) and the invariant steps. Declares abstract primitive operations that subclasses must implement. Provides hook methods with default (no-op) implementations. |
| `ConcreteClass` (`CsvProcessor`, `JsonProcessor`, `XmlProcessor`) | Implements the abstract primitive operations to provide format-specific behavior. May optionally override hook methods. Never touches the template method. |

### Collaborations

At runtime, the client creates a `ConcreteClass` instance and calls `run()`. The `run()` method in `ImportPipeline` takes full control of the sequence, calling `validate()`, then `parse()` (which dispatches to the subclass), then `transform()` (hook — subclass may override), then `load()`, then `buildReport()`. The subclass never calls the pipeline methods itself — the abstract class drives everything. This is the "Hollywood Principle" in action.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The abstract class — defines the skeleton
abstract class ImportPipeline {
  // Template method: the invariant algorithm skeleton.
  // `final` in spirit — subclasses must NOT override this.
  public run(raw: RawData): ImportResult {
    this.validate(raw);                         // step 1: shared
    const parsed   = this.parse(raw);           // step 2: abstract (varies)
    const records  = this.transform(parsed);    // step 3: hook (may vary)
    this.load(records);                         // step 4: shared
    return this.buildReport(records);           // step 5: shared
  }

  // Primitive operation — MUST be overridden
  protected abstract parse(raw: RawData): DataRecord[];

  // Hook operation — MAY be overridden (default is identity)
  protected transform(records: DataRecord[]): DataRecord[] {
    return records; // default: no transformation
  }

  // Concrete operations — invariant, shared by all subclasses
  protected validate(raw: RawData): void { /* ... */ }
  protected load(records: DataRecord[]): void { /* ... */ }
  protected buildReport(records: DataRecord[]): ImportResult { /* ... */ }
}
```

### Type Relationships

- `ImportPipeline` **defines** the template method and abstract primitive operations
- `CsvProcessor`, `JsonProcessor`, `XmlProcessor` **extend** `ImportPipeline` (inheritance, not composition)
- The client depends only on `ImportPipeline`, not on any concrete subclass (LSP-compliant)
- `DataRecord`, `RawData`, `ImportResult` are pure value types — no pattern logic

---

## [I] Interface Definition

### Public API

```typescript
// Client code — depends only on the abstract type
const pipeline: ImportPipeline = new CsvProcessor();
const result: ImportResult = pipeline.run({ content: csvString, format: 'csv' });

// Polymorphic usage — all processors share the same calling convention
const processors: ImportPipeline[] = [
  new CsvProcessor(),
  new JsonProcessor(),
  new XmlProcessor(),
];
const results = processors.map(p => p.run(rawData));

// The client never calls parse(), transform(), or load() directly.
// The template method controls all orchestration.
```

### Extension Points

To add a new format (e.g., `ParquetProcessor`):

```typescript
class ParquetProcessor extends ImportPipeline {
  // MUST implement — the only required extension point
  protected parse(raw: RawData): DataRecord[] {
    // Parquet-specific decoding logic
    return decodeParquet(raw.content);
  }

  // OPTIONAL: override hook if Parquet needs custom transformation
  protected override transform(records: DataRecord[]): DataRecord[] {
    return records.map(r => ({ ...r, source: 'parquet' }));
  }

  // validate(), load(), buildReport() are inherited — no duplication
}
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From the GoF "Consequences" section:

1. **Code reuse through factoring out common behavior.** Template methods are a fundamental technique for code reuse, especially in class libraries. They factor the invariant pipeline structure into a single place — the abstract class.

2. **The Hollywood Principle (inverted control).** The abstract class calls the subclass, not the other way around. This gives the framework control over the overall algorithm structure, preventing subclasses from bypassing required steps.

3. **Hooks give subclasses optional extension points.** Template methods call "hook" operations — operations with a default (often empty) implementation. Subclasses can extend behavior at these points without being forced to implement them. This is key to minimizing the burden on subclass authors.

4. **Abstract operations are a contract burden on subclasses.** Every abstract operation is something the subclass writer must implement. The more abstract operations you define, the more tedious subclassing becomes. Good template method design minimizes required overrides.

5. **Leads to fragile base class problem if overused.** If a subclass overrides too many steps, changes to the base class can break subclasses silently. Template Method couples subclasses to the superclass's implementation — a trade-off vs. composition.

### TypeScript-Specific Considerations

- **`abstract` keyword**: TypeScript's `abstract` class and `abstract` method keywords directly express the GoF participants. `abstract parse()` means "primitive operation."
- **`protected` visibility**: Primitive operations and hooks should be `protected` — called by the template method only, not exposed to clients. TypeScript enforces this at compile time.
- **`override` keyword**: TypeScript 4.3+ `override` keyword makes it clear which methods are template method hooks vs. new methods.
- **No `final` keyword**: TypeScript has no `final` for methods. The convention is to document that the template method must not be overridden. Abstract base classes can discourage it via code review.
- **Functional variant**: Template Method is inherently class-based — the GoF explicitly classifies it as Class scope. A functional variant uses higher-order functions where you inject step functions into a pipeline builder, but this is closer to Strategy than Template Method.

### Real-World Usage in the Wild

- **Node.js `stream.Transform`**: The `_transform(chunk, encoding, callback)` method is a primitive operation. Node provides the buffering, backpressure, and piping (the template); you implement only the transformation step.
- **React class components**: `render()` is the primitive operation; `componentDidMount()` / `componentDidUpdate()` / `componentWillUnmount()` are hooks. React's reconciler is the abstract class calling these defined points.
- **Jest / Vitest test runners**: `beforeAll`, `beforeEach`, `afterEach`, `afterAll` are hook operations injected into a test lifecycle template method. The test runner controls the sequence.
- **TypeORM / Sequelize**: `EntityManager.save()` is a template method — it calls `beforeInsert()` hook → execute SQL → `afterInsert()` hook. You override the hooks, not the save logic.
- **NestJS lifecycle hooks**: `OnModuleInit`, `OnApplicationBootstrap`, `OnModuleDestroy` are hooks in NestJS's application startup template method.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Strategy | Alternative to | Template Method uses **inheritance** to vary steps; Strategy uses **composition** to swap the whole algorithm. Template Method is decided at compile time; Strategy can be swapped at runtime. |
| Factory Method | Often used with | Template Method frequently uses Factory Method for one of its steps (e.g., the template method calls `createDocument()`, which is a factory method subclasses override). |
| Builder | Similar problem, different solution | Both separate construction from representation. Builder focuses on constructing complex objects step-by-step with a director; Template Method focuses on fixing an algorithm's sequence. |
| Hook Method | Subset of | Hook operations are the optional, default-implemented steps within a Template Method. Not a separate GoF pattern — a naming convention within Template Method. |

### Key Design Insights

1. **Inheritance is the mechanism, not the goal.** Template Method is the one GoF pattern that genuinely requires inheritance — not as a code-reuse shortcut, but because the parent class must control the calling sequence. If you don't need a fixed sequence enforced by the parent, Strategy (composition) is almost always preferable.

2. **Distinguish abstract operations from hooks.** Abstract operations (must override) are the mandatory variation points. Hook operations (may override) are optional extension points with sensible defaults. Confusing these two makes subclassing painful. Document the distinction explicitly in code.

3. **The common mistake: overriding the template method itself.** If a subclass overrides `run()`, the pattern breaks — the invariant sequence is no longer guaranteed. In TypeScript, document this constraint clearly (TypeScript has no `final` method keyword). Consider wrapping the template method in a public method that calls a `protected doRun()` to create a seam.
