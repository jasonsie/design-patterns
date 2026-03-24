# Design Patterns Project Overview

## Purpose
A learning project implementing all 23 GoF (Gang of Four) design patterns in TypeScript. Status: **complete**. Uses the RADIO framework for README documentation and bilingual (EN + 繁體中文) design scenarios.

## Tech Stack
- **Language**: TypeScript 5.6, strict mode, ESM (NodeNext)
- **Runtime**: Node.js with `tsx` for direct TS execution
- **Testing**: Vitest 2.x
- **No frameworks** — pure TypeScript OOP + functional patterns

## Project Root Structure
```
patterns/
  01-foundation/    — strategy, observer, decorator, factory-method, template-method, composite, adapter, facade
  02-intermediate/  — abstract-factory, builder, singleton, proxy, command, iterator, state
  03-advanced/      — bridge, flyweight, mediator, memento, chain-of-responsibility
  04-specialized/   — prototype, visitor, interpreter
reference/          — Design_Patterns.pdf (GoF book)
CLAUDE.md           — Claude Code instructions
SUMMARY_MAP.md      — classification table, pattern relationships, learning order
tsconfig.json       — NodeNext, strict, ES2022
package.json        — scripts: test, test:watch
```

## Per-Pattern Folder Structure
```
patterns/{tier}/{name}/
  README.md               # RADIO walkthrough, bilingual (EN + 繁體中文)
  src/
    {name}.ts             # Core: abstract + concrete classes, OOP + functional variants
    {name}.test.ts        # Vitest tests
  examples/{scenario}/    # FE folder structure (NOT flat files)
    types/index.ts
    {role}/               # strategies/, handlers/, states/, factories/, commands/…
    services/index.ts
    utils/index.ts
    index.ts              # Entry point
```
