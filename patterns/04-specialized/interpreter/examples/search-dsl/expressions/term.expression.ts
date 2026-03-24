/**
 * TerminalExpressions for the Search DSL.
 *
 * Re-exports the core FieldExpression (exact/array/substring match) and
 * adds a domain-specific WildcardExpression that demonstrates the
 * Interpreter pattern's open-for-extension property:
 * new grammar rules become new Expression classes without modifying existing ones.
 */

export { FieldExpression, NotExpression } from '../../../src/interpreter.js';

import type { Expression, SearchContext } from '../types/index.js';

// ─── WildcardExpression ───────────────────────────────────────────────────────

/**
 * WildcardExpression — TerminalExpression (domain extension).
 *
 * Matches when `context[field]` starts with the given prefix.
 * A trailing `*` in the pattern is treated as the wildcard sentinel.
 *
 * Example: `new WildcardExpression('status', 'in*')` matches
 * 'in-progress', 'in-review', etc.
 */
export class WildcardExpression implements Expression {
  private readonly prefix: string;

  constructor(
    /** The field name to inspect (e.g., 'status', 'priority') */
    public readonly field: string,
    /** Pattern with optional trailing `*` (e.g., 'in*', 'high*') */
    public readonly pattern: string,
  ) {
    this.prefix = pattern.endsWith('*')
      ? pattern.slice(0, -1).toLowerCase()
      : pattern.toLowerCase();
  }

  interpret(context: SearchContext): boolean {
    const value = (context as Record<string, unknown>)[this.field];
    if (typeof value !== 'string') return false;
    return value.toLowerCase().startsWith(this.prefix);
  }

  toString(): string {
    return `${this.field}:${this.pattern}`;
  }
}
