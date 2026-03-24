# Skill: implement-design-pattern

Implement a complete GoF design pattern folder. This skill is executed by a subagent to keep the main thread context-free.

## Input

You receive:
- `PATTERN_NAME`: The name of the pattern to implement (e.g., "strategy", "observer")
- The RAG output from `design-pattern-rag` skill (4 fields: Structure, Design Question, Consequences, Related Patterns)
- `SUMMARY_MAP.md` path for related-patterns context

## Your 5-Step Process

### Step 1: RAG — Actively Read the PDF

**You MUST call the Read tool on the actual PDF file.** Do not skip this or rely on memory.

1. Look up your pattern's page range in `.claude/skills/design-pattern-rag.md` (the PDF Page Map table)
2. Call Read with the `pages` parameter:
   ```
   Read(
     file_path = "/Users/jason/Developer/x-learn/programming-concepts/design-patterns/reference/Design_Patterns.pdf",
     pages = "{start}-{end}"
   )
   ```
3. If the range spans > 10 pages, do **two Read calls** (pages split at the midpoint) — the PDF tool has a 20-page max
4. From the actual PDF content, extract:
   - **Intent**: the one-liner definition from the GoF "Intent" section
   - **Structure**: ASCII reconstruction of the class diagram + participant descriptions
   - **Consequences**: verbatim from the GoF "Consequences" section
   - **Related Patterns**: verbatim from the GoF "Related Patterns" section

Follow the full extraction instructions in `.claude/skills/design-pattern-rag.md`.

### Step 2: Deep Research

**Do NOT read `reference/doc/` or `reference/example/` files.** Instead, use your knowledge and reasoning to find compelling, modern real-world examples:

- Where does this pattern appear in popular open-source projects? (React, Vue, Express, NestJS, TypeORM, Axios, etc.)
- What real engineering problems does it solve that developers encounter weekly?
- What are the failure modes when this pattern is NOT used?
- What are the TypeScript-specific idioms for this pattern?

Think deeply. The goal is production-quality insight, not textbook repetition.

### Step 3: Craft the Design Question

Based on your research, write ONE concrete design question that:
- Describes a realistic business scenario a developer would actually face
- Naturally leads to this pattern without naming it
- Is specific enough to have concrete requirements (not "design a system")
- Works in both English and Traditional Chinese

### Step 4: Build the RADIO README

Create `patterns/{name}/README.md` following this exact structure:

```markdown
# {Pattern Name}

## Design Scenario (設計情境)

> **EN**: {Concrete design question from Step 3}
> **中文**: {Same question in Traditional Chinese}

---

## [R] Requirements Exploration

### Core Problem
{1-2 paragraphs: What is varying? What should stay stable? What breaks without this pattern?}

### When to Use This Pattern
- {Condition 1}
- {Condition 2}
- {Condition 3}

### When NOT to Use It
- {Anti-condition 1: when the simpler approach is fine}
- {Anti-condition 2}

---

## [A] Architecture

### Classification
- **Category**: Creational | Structural | Behavioral
- **Scope**: Class | Object
- **Core principle**: {One-liner: what OO principle this embodies, e.g., "Favor composition over inheritance"}

### Structure

{ASCII class diagram with all participants labeled}

### Participants
| Role | Description |
|------|-------------|
| {Participant} | {Responsibility} |
| ... | ... |

### Collaborations
{How participants interact at runtime — the sequence of calls}

---

## [D] Data Model

### Core Interfaces (TypeScript)

\`\`\`typescript
// Show the key interfaces/types that define the pattern's contract
\`\`\`

### Type Relationships
{implements / extends / composes — describe the relationship graph}

---

## [I] Interface Definition

### Public API

\`\`\`typescript
// What the client code looks like — the usage surface
\`\`\`

### Extension Points
{How to add a new concrete implementation — show what to implement/extend}

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)
{Numbered list from GoF — extracted in Step 1}

### TypeScript-Specific Considerations
- {Generics usage}
- {Functional variant with closures/HOFs if applicable}
- {Union types / discriminated unions if applicable}

### Real-World Usage in the Wild
- {Framework/library 1}: {How it uses this pattern}
- {Framework/library 2}: {How it uses this pattern}

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| {Pattern} | {Type} | {One-line explanation} |

### Key Design Insights
1. {Most important insight about this pattern}
2. {Second insight}
3. {Third insight — often a common mistake to avoid}
```

### Step 5: Implement the Code

#### `patterns/{name}/src/{name}.ts`

Implement the pattern with:
1. **OOP variant**: Full class hierarchy with interfaces — this is the canonical GoF structure
2. **Functional variant** (where applicable): Closures, higher-order functions, or TypeScript-specific idioms
3. Inline comments explaining each participant's role
4. Runnable demo at the bottom (`// --- Demo ---` section)

**Style requirements:**
- `strict: true` TypeScript — no `any`
- Generics where they genuinely add value
- Real domain names (not `ConcreteStrategyA`) — use the domain from the design question

#### `patterns/{name}/src/{name}.test.ts`

Write tests that:
1. Test the pattern's core behavior (swap/compose/notify/etc.)
2. Demonstrate extensibility — add a NEW concrete implementation and verify it works
3. Use `vitest` (`import { describe, it, expect } from 'vitest'`)

#### `patterns/{name}/examples/{scenario-name}/` — Complete FE Folder Structure

**PRIORITY: This is the most important output.** The examples directory must be structured like a real frontend feature folder — not a single flat file. It should reflect how a developer would actually organize this code in a production codebase.

**Standard FE folder structure:**

```
examples/
  {scenario-name}/
    types/
      index.ts              # All interfaces, types, enums for this domain
    {pattern-role-plural}/  # Named after the pattern participants:
      {concrete-1}.ts       #   strategies/ adapters/ decorators/ handlers/
      {concrete-2}.ts       #   commands/ observers/ states/ visitors/ etc.
      {concrete-3}.ts
      index.ts              # Re-exports all concrete implementations
    services/
      {context-service}.ts  # The Context class / orchestration / facade layer
      index.ts
    utils/
      index.ts              # Domain-specific helpers (formatting, validation, etc.)
    index.ts                # Entry point: imports all layers, runs main() demo
```

**Naming the `{pattern-role-plural}/` folder by pattern:**
| Pattern | Folder name |
|---------|-------------|
| Strategy | `strategies/` |
| Observer | `observers/` (or `subscribers/`) |
| Decorator | `decorators/` |
| Adapter | `adapters/` |
| Factory Method | `creators/` or `factories/` |
| Template Method | `processors/` or `pipelines/` |
| Composite | `components/` |
| Facade | `adapters/` (vendor adapters) |
| Command | `commands/` |
| State | `states/` |
| Proxy | `proxies/` |
| Iterator | `iterators/` |
| Chain of Responsibility | `handlers/` |
| Bridge | `implementations/` |
| Visitor | `visitors/` |
| Mediator | `participants/` |
| Builder | `builders/` |
| Singleton | `services/` (skip — singleton is the service itself) |
| Abstract Factory | `factories/` |
| Memento | `mementos/` |
| Flyweight | `flyweights/` |
| Prototype | `prototypes/` |
| Interpreter | `expressions/` |

**Requirements for each file:**
- `types/index.ts` — all domain interfaces, zero implementation logic
- `{pattern-role}/` files — each concrete class in its own file, named `{domain}.{role}.ts` (e.g., `credit-card.strategy.ts`, `line-pay.strategy.ts`)
- `services/{context-service}.ts` — the Context or orchestration class, imports from types/ and {pattern-role}/
- `utils/index.ts` — pure helpers only (no pattern classes)
- `index.ts` — entry point: import everything, define `main()`, run it

**Each concrete implementation file (`{pattern-role}/{domain}.{role}.ts`):**
- One class per file
- Implements the interface from `types/`
- Has a brief comment: `// Concrete {Role}: {what makes this one different}`
- No `any` types

**`index.ts` (entry point):**
- Opens with a block comment: `// Problem: {what breaks without this pattern}`
- Imports all layers
- `async function main()` demonstrating: the scenario from the design question, 2-3 concrete implementations in action, runtime swap/extension, and output that tells a story
- Ends with `main().catch(console.error)`
- Runnable: `npx tsx patterns/{name}/examples/{scenario-name}/index.ts`

**Example: Strategy / payment-gateway/**
```
examples/
  payment-gateway/
    types/
      index.ts              # PaymentStrategy, Order, PaymentResult, Currency
    strategies/
      credit-card.strategy.ts   # CreditCardStrategy
      line-pay.strategy.ts      # LinePayStrategy
      apple-pay.strategy.ts     # ApplePayStrategy
      index.ts                  # re-exports all 3
    services/
      checkout.service.ts       # CheckoutService (Context)
      index.ts
    utils/
      index.ts                  # formatCurrency(), formatReceipt()
    index.ts                    # main() demo runner
```

## File Structure to Create

```
patterns/
  {name}/
    README.md
    src/
      {name}.ts
      {name}.test.ts
    examples/
      {scenario-name}/
        types/
          index.ts
        {pattern-role-plural}/
          {concrete-1}.ts
          {concrete-2}.ts
          {concrete-3}.ts
          index.ts
        services/
          {context-service}.ts
          index.ts
        utils/
          index.ts
        index.ts
```

## Quality Bar

- The design question must be something a real senior engineer would ask in an interview
- The README walkthrough must show *thinking process*, not just definitions
- The code must be production-quality TypeScript that a developer could adapt for real use
- The functional variant (where applicable) should show how modern TS/JS idioms express the same pattern
- **The examples/ folder MUST use the full FE folder structure above — no single-file shortcuts**
- Tests must pass: `npx vitest run patterns/{name}/`
- Example must run: `npx tsx patterns/{name}/examples/{scenario-name}/index.ts`
