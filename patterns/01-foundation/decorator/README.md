# Decorator

## Design Scenario (設計情境)

> **EN**: Your API response pipeline needs composable middleware: auth token injection, request logging, retry logic, response caching, error normalization. Teams need different combinations per endpoint. How do you avoid a class-per-combination explosion?
> **中文**: 你的 API 請求管道需要可組合的中介層：auth token 注入、請求日誌、重試邏輯、響應快取、錯誤標準化。不同端點需要不同組合，你如何避免每種組合都建一個類別？

---

## [R] Requirements Exploration

### Core Problem

A naive approach to adding features to a logger would use inheritance: `TimestampLogger`, `TimestampColorLogger`, `TimestampColorJsonLogger`, and so on. With 5 features, you'd need up to 2^5 = 32 subclasses to cover every combination — and that count explodes with every new feature added. This is the classic "class explosion" problem that inheritance creates when you need to compose behaviors.

What varies is which decorations are applied and in what order. What stays stable is the `Logger` interface — every decorated logger still exposes the same `log()` method. The Decorator pattern keeps the interface fixed while allowing arbitrary composition of behaviors at runtime by wrapping objects in a chain: each decorator holds a reference to the next logger, calls it, and adds its own behavior before or after.

### When to Use This Pattern

- You need to add responsibilities to individual objects without affecting other objects of the same class
- You want to compose behaviors dynamically at runtime (not statically at compile time via inheritance)
- Extension by subclassing is impractical due to a large number of independent behavior dimensions
- You want to wrap third-party objects you cannot subclass (e.g., sealed classes, SDK types)

### When NOT to Use It

- There are only 2-3 fixed combinations — a simple subclass or configuration flag is clearer and less indirection
- The wrapping chain becomes very deep (10+ layers) and debugging the call stack becomes painful
- Identity comparisons matter — `decorator instanceof ConcreteComponent` returns false, which can break code that checks types

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Favor composition over inheritance — add behavior by wrapping, not by subclassing

### Structure

```
«interface»
Logger
─────────────────────────────
+ log(entry: LogEntry): void
        △
        │ implements
        │
  ┌─────┴──────────────────────────┐
  │                                │
ConsoleLogger              LoggerDecorator (abstract)
──────────────             ──────────────────────────
+ log(entry)               - wrapped: Logger
                           + log(entry): void  ← calls wrapped.log()
                                    △
              ┌─────────────────────┼──────────────────────┐
              │                     │                      │
  TimestampDecorator    LogLevelDecorator    ColorDecorator  ...
  ─────────────────     ─────────────────    ──────────────
  + log(entry)          + log(entry)         + log(entry)
```

At runtime, a typical composition looks like:

```
client → TimestampDecorator
           → LogLevelDecorator
               → ColorDecorator
                   → ConsoleLogger  ← base "real" operation
```

### Participants

| Role | Description |
|------|-------------|
| `Logger` | Component interface — defines `log()` that both concrete components and decorators implement |
| `ConsoleLogger` | ConcreteComponent — the base object that performs the actual logging operation |
| `LoggerDecorator` | Decorator abstract class — holds a reference to a `Logger` and delegates `log()` to it; subclasses add behavior around the delegation |
| `TimestampDecorator` | ConcreteDecorator — prepends a timestamp to the log entry before delegating |
| `LogLevelDecorator` | ConcreteDecorator — filters entries below a minimum level before delegating |
| `ColorDecorator` | ConcreteDecorator — applies ANSI color codes based on log level before delegating |
| `JsonFormatDecorator` | ConcreteDecorator — serializes the entry as JSON instead of plain text before delegating |
| `RemoteShipDecorator` | ConcreteDecorator — forwards log entries to a remote endpoint after delegating |

### Collaborations

1. The client creates a `ConsoleLogger` and wraps it with one or more `LoggerDecorator` instances in the desired order
2. When the client calls `log(entry)` on the outermost decorator, each decorator performs its own behavior and then calls `this.wrapped.log(entry)` to propagate down the chain
3. The `ConsoleLogger` at the bottom of the chain performs the actual output
4. Decorators applied earlier in the chain execute their pre-processing first; post-processing executes in reverse order as the call stack unwinds

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The Component interface — stable contract that everything implements
interface Logger {
  log(entry: LogEntry): void;
}

// The value object flowing through the chain
interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly timestamp?: Date;
  readonly context?: Record<string, unknown>;
  // Decorators can enrich this by spreading and adding fields
}

enum LogLevel {
  DEBUG = 0,
  INFO  = 1,
  WARN  = 2,
  ERROR = 3,
}

// Abstract Decorator — the key structural element
abstract class LoggerDecorator implements Logger {
  constructor(protected readonly wrapped: Logger) {}
  abstract log(entry: LogEntry): void;
  // Subclasses call this.wrapped.log(enrichedEntry) to delegate
}
```

### Type Relationships

- `ConsoleLogger` **implements** `Logger` (ConcreteComponent)
- `LoggerDecorator` **implements** `Logger` and **composes** `Logger` (holds a reference)
- All concrete decorators **extend** `LoggerDecorator`
- The composition is recursive: a decorator wraps any `Logger`, which may itself be a decorator

---

## [I] Interface Definition

### Public API

```typescript
// Build a logger with timestamp + level filter + color output
const logger: Logger = new ColorDecorator(
  new LogLevelDecorator(
    new TimestampDecorator(
      new ConsoleLogger()
    ),
    LogLevel.INFO  // filter out DEBUG
  )
);

// Client only knows Logger interface — has no idea it's a decorated chain
logger.log({ level: LogLevel.INFO, message: 'Server started on port 3000' });
logger.log({ level: LogLevel.DEBUG, message: 'This will be filtered out' });

// Swap to JSON output for production — same interface, different chain
const prodLogger: Logger = new JsonFormatDecorator(
  new RemoteShipDecorator(
    new TimestampDecorator(new ConsoleLogger()),
    'https://logs.example.com/ingest'
  )
);
```

### Extension Points

To add a new decorator (e.g., `SamplingDecorator` that randomly drops entries):

```typescript
class SamplingDecorator extends LoggerDecorator {
  constructor(wrapped: Logger, private readonly sampleRate: number) {
    super(wrapped);
  }
  log(entry: LogEntry): void {
    if (Math.random() < this.sampleRate) {
      this.wrapped.log(entry);  // only forward a fraction of entries
    }
  }
}
```

No existing code needs to change — the new decorator is immediately composable with all existing ones.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

1. **More flexibility than static inheritance.** Decorators can be mixed and composed at runtime in any combination. Responsibilities can be added and removed on a per-object basis rather than applying to an entire class.
2. **Avoids feature-laden classes high up in the hierarchy.** You can define a simple class and add responsibilities incrementally rather than building a complex base class that tries to anticipate all features.
3. **A decorator and its component aren't identical.** A decorated component is not identical to the component itself — you shouldn't rely on object identity when using decorators.
4. **Lots of little objects.** A design that uses Decorator often results in systems composed of lots of small objects that look similar. The objects differ only in the way they are interconnected, making them hard to debug and understand without knowing the pattern.

### TypeScript-Specific Considerations

- **Generics**: The decorator abstract class can be made generic `LoggerDecorator<T extends Logger>` to enforce strict wrapping, though a plain `Logger` type parameter is sufficient for most cases
- **Functional variant with closures/HOFs**: In TypeScript, the decorator pattern can be expressed as a higher-order function: a function that takes a `Logger` and returns a new `Logger`, using closures to capture configuration — this eliminates the need for classes entirely and composes naturally with `pipe()` utilities
- **Readonly spreading for immutable enrichment**: TypeScript's spread operator makes it natural to enrich `LogEntry` without mutation: `this.wrapped.log({ ...entry, timestamp: new Date() })`
- **Union types**: `LogLevel` is best expressed as a `const enum` or numeric enum rather than a union of strings, allowing numeric comparisons for level filtering

### Real-World Usage in the Wild

- **Node.js / Winston**: Winston's transport system is a decorator chain — each transport wraps a formatter, which wraps another formatter. The `colorize()`, `timestamp()`, `json()` formatters are all decorators on the base log entry
- **Express / Koa middleware**: `app.use(middleware)` is the functional equivalent of the Decorator pattern — each middleware function wraps the next, adding behavior around the request/response cycle. This is the "middleware pipeline" form of Decorator
- **Java I/O Streams**: The original GoF example — `new BufferedReader(new InputStreamReader(new FileInputStream("file.txt")))` — every wrapper adds a behavior while preserving the `Reader` interface
- **Axios interceptors**: `axios.interceptors.request.use(fn)` stacks request transformers that each wrap the next, equivalent to `RequestDecorator` instances
- **React Higher-Order Components (HOC)**: `withAuth(withLogging(MyComponent))` is a functional decorator chain on React components, adding auth and logging behavior without modifying the base component

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Similar structure, different intent | Both use recursive composition and a shared interface; Composite is for tree structures (part-whole hierarchies), Decorator is for adding behavior to a single object |
| Strategy | Changes algorithm, not structure | Strategy swaps the entire algorithm inside an object; Decorator wraps an object to add behavior while keeping the same interface and delegating to the original |
| Adapter | Changes interface; Decorator preserves it | Adapter converts one interface to another; Decorator keeps the same interface and adds responsibilities |
| Proxy | Similar wrapping structure, different intent | Proxy controls access to an object (lazy init, remote access, access control); Decorator adds responsibilities. Proxy often manages the lifecycle of its subject; Decorator does not |
| Chain of Responsibility | Often used with | CoR passes a request along a chain until one handler processes it; Decorator always delegates to the wrapped object and all decorators in the chain apply their behavior |

### Key Design Insights

1. **The interface is the contract that makes composition possible.** Every decorator and every concrete component must implement exactly the same interface. If you break this, the chain cannot be assembled. This is why the Component interface should be lean — adding methods to it means every decorator must implement them.
2. **Order of decoration matters and is the client's responsibility.** Wrapping `ColorDecorator(LogLevelDecorator(base))` vs `LogLevelDecorator(ColorDecorator(base))` produces different behavior — in the first case, color is applied only to entries that pass the level filter; in the second, color is applied before filtering. This composability is a feature, but it requires the caller to think about order.
3. **The functional variant (HOF/middleware) is often simpler in TypeScript.** When the decorated object has only one method, a higher-order function `(logger: Logger) => Logger` is all you need. This avoids class boilerplate and composes naturally: `pipe(withTimestamp, withLevelFilter(LogLevel.INFO), withColor)(new ConsoleLogger())`. Reserve the class-based Decorator for objects with multiple methods that all need consistent decoration.
