# Design Patterns Project — Claude Instructions

## Project

All 23 GoF design patterns implemented in TypeScript. Status: **complete**.

## Pattern Folder Structure

```
patterns/
  01-foundation/    — strategy, observer, decorator, factory-method,
                       template-method, composite, adapter, facade
  02-intermediate/  — abstract-factory, builder, singleton, proxy,
                       command, iterator, state
  03-advanced/      — bridge, flyweight, mediator, memento, chain-of-responsibility
  04-specialized/   — prototype, visitor, interpreter

patterns/{tier}/{name}/
  README.md               # RADIO walkthrough, bilingual (EN + 繁體中文) design scenario
  src/
    {name}.ts             # Core: abstract + concrete classes, OOP + functional variants
    {name}.test.ts        # Vitest tests
  examples/{scenario}/    # FE folder structure (NOT a flat file)
    types/index.ts
    {role}/               # strategies/, handlers/, states/, factories/, commands/…
    services/index.ts
    utils/index.ts
    index.ts              # Entry point — npx tsx … index.ts
```

## Commands

```bash
npx tsx patterns/{tier}/{name}/examples/{scenario}/index.ts   # run example
npx vitest run patterns/{tier}/{name}/                        # run one pattern
npx vitest run patterns/{tier}/                               # run one tier
npx vitest run                                                # run all
```

## Adding or Modifying a Pattern

Use the `design-pattern-builder` agent (Skill tool or Agent tool with `subagent_type: "design-pattern-builder"`). It runs the RAG skill against `reference/Design_Patterns.pdf` and follows the `implement-design-pattern` skill to produce the full folder.

Do NOT create flat `example-01.ts` files. All examples must use the FE folder structure above.

## Key Reference Files

- `reference/Design_Patterns.pdf` — GoF book (primary source, page map in `.claude/skills/design-pattern-rag.md`)
- `SUMMARY_MAP.md` — classification table, pattern relationships, learning order
- `Principle-RADIO-Framework-System-Design.md` — RADIO framework definition
- `.claude/skills/implement-design-pattern.md` — implementation skill
- `.claude/skills/design-pattern-rag.md` — PDF extraction skill

## Conventions

- All TypeScript, strict mode, ESM (`NodeNext`)
- OOP variant first, then functional variant in the same file
- README uses RADIO structure: Requirements → Architecture → Data Model → Interface → Optimizations
- Design scenario always bilingual: EN question first, then 繁體中文 translation
