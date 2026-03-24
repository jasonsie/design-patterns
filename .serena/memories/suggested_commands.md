# Suggested Commands

## Running Examples
```bash
npx tsx patterns/{tier}/{name}/examples/{scenario}/index.ts
# e.g.
npx tsx patterns/01-foundation/adapter/examples/http-client-migration/index.ts
```

## Running Tests
```bash
npx vitest run                                    # all patterns
npx vitest run patterns/{tier}/{name}/            # single pattern
npx vitest run patterns/{tier}/                   # whole tier
npm test                                          # alias for vitest run
npm run test:watch                                # watch mode
```

## TypeScript Compilation Check
```bash
npx tsc --noEmit                                  # type-check without emitting
```

## System Utilities (Darwin/macOS)
```bash
ls, find, grep, cat, cd, git, npm, npx
```
