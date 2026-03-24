# Task Completion Checklist

After implementing or modifying a pattern:

1. **Type-check**: `npx tsc --noEmit` — ensure no TypeScript errors
2. **Run tests**: `npx vitest run patterns/{tier}/{name}/` — all tests pass
3. **Run example**: `npx tsx patterns/{tier}/{name}/examples/{scenario}/index.ts` — example executes cleanly
4. **Verify structure**: example uses FE folder structure (not flat files)
5. **README**: follows RADIO format, bilingual scenario (EN + 繁體中文)

## Adding a New Pattern
Use the `design-pattern-builder` agent — it runs RAG against `reference/Design_Patterns.pdf` and follows `implement-design-pattern` skill. Do NOT build manually from scratch.
