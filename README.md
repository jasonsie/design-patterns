# GoF Design Patterns in TypeScript

A complete implementation of all 23 Gang of Four design patterns in TypeScript, following the RADIO framework with bilingual (EN + 繁體中文) design scenarios.

## Structure

```
patterns/
  01-foundation/            # Strategy, Observer, Decorator, Factory Method,
  02-intermediate/          # Template Method, Composite, Adapter, Facade
  03-advanced/              # Abstract Factory, Builder, Singleton, Proxy,
  04-specialized/           # Command, Iterator, State, Bridge, Flyweight,
                            # Mediator, Memento, CoR, Prototype, Visitor, Interpreter
    {pattern-name}/
      README.md             # RADIO walkthrough (bilingual design scenario)
      src/
        {name}.ts           # Core implementation: OOP + functional variants
        {name}.test.ts      # Vitest tests
      examples/
        {scenario}/         # Real-world FE folder structure
          types/index.ts    # All interfaces & types
          {role}/           # strategies/, handlers/, states/, factories/…
          services/index.ts # Orchestration / context layer
          utils/index.ts    # Pure helpers
          index.ts          # Entry point: main() demo runner
```

## Run Examples

```bash
# Run any example
npx tsx patterns/{tier}/{name}/examples/{scenario}/index.ts

# Examples
npx tsx patterns/01-foundation/strategy/examples/payment-gateway/index.ts
npx tsx patterns/01-foundation/observer/examples/stock-dashboard/index.ts
npx tsx patterns/04-specialized/visitor/examples/ast-operations/index.ts
```

## Run Tests

```bash
# Single pattern
npx vitest run patterns/01-foundation/strategy/

# All patterns in a tier
npx vitest run patterns/01-foundation/

# All patterns
npx vitest run
```

## Learning Order

See [`SUMMARY_MAP.md`](./SUMMARY_MAP.md) for the full classification table, pattern relationships, and recommended learning order.

| Tier | Patterns |
|------|---------|
| 1 — Foundation | Strategy, Observer, Decorator, Factory Method, Template Method, Composite, Adapter, Facade |
| 2 — Intermediate | Abstract Factory, Builder, Singleton, Proxy, Command, Iterator, State |
| 3 — Advanced | Bridge, Flyweight, Mediator, Memento, Chain of Responsibility |
| 4 — Specialized | Prototype, Visitor, Interpreter |

## Key Files

| File | Purpose |
|------|---------|
| `SUMMARY_MAP.md` | Classification table, pattern relationships, problem-to-pattern mapping |
| `Principle-RADIO-Framework-System-Design.md` | RADIO framework reference |
| `reference/Design_Patterns.pdf` | GoF original book (source of truth) |
