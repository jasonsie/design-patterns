# Code Style & Conventions

## TypeScript
- Strict mode enabled (`"strict": true`)
- ESM with NodeNext module resolution
- Target: ES2022
- No docstrings required; code should be self-documenting

## Pattern Implementation Style
- **OOP variant first**, then functional variant in the same `src/{name}.ts` file
- Abstract classes/interfaces define the contract
- Concrete classes implement/extend
- Export both OOP and functional variants from the same file

## README Format (RADIO framework)
Every pattern README uses:
- **R**equirements — problem statement
- **A**rchitecture — structural overview
- **D**ata Model — key types/interfaces
- **I**nterface — public API
- **O**ptimizations — trade-offs and variants

Design scenario is always **bilingual**: English question first, then 繁體中文 translation.

## Examples
- All examples use the **FE folder structure** — never flat `example-01.ts` files
- Entry point is always `examples/{scenario}/index.ts`
- Roles organized in subdirectories: `strategies/`, `handlers/`, `states/`, `factories/`, `commands/`, etc.

## File Naming
- `kebab-case` for filenames and directories
- Pattern source: `src/{name}.ts` and `src/{name}.test.ts`
