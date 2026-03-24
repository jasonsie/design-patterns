/**
 * Interpreter Pattern — Search Query DSL
 *
 * Intent (GoF): Given a language, define a representation for its grammar along
 * with an interpreter that uses the representation to interpret sentences in
 * the language.
 *
 * Participants:
 *   - Expression          : the AbstractExpression interface (interpret)
 *   - FieldExpression     : TerminalExpression — matches field:value
 *   - AndExpression,
 *     OrExpression,
 *     NotExpression       : NonterminalExpression — composites of other Expressions
 *   - SearchContext       : the context against which expressions are evaluated
 *   - QueryParser         : parses a DSL string into an Expression tree
 */

// ─── Domain: SearchContext ────────────────────────────────────────────────────

/**
 * SearchContext — the context.
 *
 * Represents a single record (e.g., an issue in a project management system)
 * against which a search query is evaluated.
 * Each field corresponds to a DSL field name like `status:open`.
 */
export interface SearchContext {
  readonly status: string;
  readonly priority: string;
  readonly assignee: string;
  readonly type: string;
  readonly tags: readonly string[];
  readonly title?: string;
}

// ─── AbstractExpression interface ─────────────────────────────────────────────

/**
 * Expression — the AbstractExpression interface.
 *
 * Every node in the expression tree must implement `interpret()`.
 * Terminal expressions check a single condition.
 * Nonterminal expressions combine two sub-expressions.
 */
export interface Expression {
  /** Evaluate this expression against the given context */
  interpret(context: SearchContext): boolean;
  /** Returns a human-readable representation of this expression */
  toString(): string;
}

// ─── TerminalExpression: FieldExpression ──────────────────────────────────────

/**
 * FieldExpression — TerminalExpression.
 *
 * Matches records where `context[field]` equals `value` (case-insensitive).
 * Handles special cases:
 *   - `tags` field: checks if value is included in the tags array
 *   - `title` field: substring match
 *   - all other fields: exact match
 *
 * Represents DSL tokens like: `status:open`, `priority:high`, `assignee:me`
 */
export class FieldExpression implements Expression {
  constructor(
    /** The field name to match against (e.g., 'status', 'priority') */
    public readonly field: string,
    /** The expected value (e.g., 'open', 'high') */
    public readonly value: string,
  ) {}

  interpret(context: SearchContext): boolean {
    // SearchContext has a fixed shape; we cast via unknown for dynamic field lookup
    const fieldValue = (context as unknown as Record<string, unknown>)[this.field];
    const matchValue = this.value.toLowerCase();

    if (fieldValue === undefined) return false;

    // Tags array: check for inclusion
    if (this.field === 'tags' && Array.isArray(fieldValue)) {
      return (fieldValue as string[]).some((tag) => tag.toLowerCase() === matchValue);
    }

    // Title: substring match
    if (this.field === 'title' && typeof fieldValue === 'string') {
      return fieldValue.toLowerCase().includes(matchValue);
    }

    // All other fields: exact match (case-insensitive)
    if (typeof fieldValue === 'string') {
      return fieldValue.toLowerCase() === matchValue;
    }

    return false;
  }

  toString(): string {
    return `${this.field}:${this.value}`;
  }
}

// ─── NonterminalExpression: AndExpression ────────────────────────────────────

/**
 * AndExpression — NonterminalExpression.
 *
 * Logical AND: both left AND right must match.
 * Implements short-circuit evaluation: if left is false, right is not evaluated.
 */
export class AndExpression implements Expression {
  constructor(
    public readonly left: Expression,
    public readonly right: Expression,
  ) {}

  interpret(context: SearchContext): boolean {
    return this.left.interpret(context) && this.right.interpret(context);
  }

  toString(): string {
    return `(${this.left.toString()} AND ${this.right.toString()})`;
  }
}

// ─── NonterminalExpression: OrExpression ─────────────────────────────────────

/**
 * OrExpression — NonterminalExpression.
 *
 * Logical OR: either left OR right must match.
 * Implements short-circuit evaluation: if left is true, right is not evaluated.
 */
export class OrExpression implements Expression {
  constructor(
    public readonly left: Expression,
    public readonly right: Expression,
  ) {}

  interpret(context: SearchContext): boolean {
    return this.left.interpret(context) || this.right.interpret(context);
  }

  toString(): string {
    return `(${this.left.toString()} OR ${this.right.toString()})`;
  }
}

// ─── NonterminalExpression: NotExpression ────────────────────────────────────

/**
 * NotExpression — NonterminalExpression.
 *
 * Logical NOT: negates the result of the inner expression.
 */
export class NotExpression implements Expression {
  constructor(
    public readonly inner: Expression,
  ) {}

  interpret(context: SearchContext): boolean {
    return !this.inner.interpret(context);
  }

  toString(): string {
    return `NOT(${this.inner.toString()})`;
  }
}

// ─── QueryParser ──────────────────────────────────────────────────────────────

/**
 * QueryParser — parses a DSL string into an Expression tree.
 *
 * Supported grammar:
 *
 *   query      = or_expr
 *   or_expr    = and_expr ('OR' and_expr)*
 *   and_expr   = not_expr ('AND' not_expr)*
 *   not_expr   = 'NOT' not_expr | primary
 *   primary    = field_expr | '(' query ')'
 *   field_expr = identifier ':' value
 *
 * Precedence (highest to lowest): NOT > AND > OR
 * This matches the natural expectation for search queries.
 *
 * Examples:
 *   "status:open"
 *   "status:open AND priority:high"
 *   "status:open AND priority:high OR assignee:me"
 *   "NOT status:closed AND (priority:high OR priority:critical)"
 */
export class QueryParser {
  private tokens: string[] = [];
  private pos = 0;

  /**
   * Parse the query string and return an Expression tree.
   * @throws {SyntaxError} if the query is malformed
   */
  parse(query: string): Expression {
    this.tokens = this.tokenize(query);
    this.pos = 0;
    const expr = this.parseOrExpr();
    if (this.pos < this.tokens.length) {
      throw new SyntaxError(`Unexpected token "${this.tokens[this.pos]}" at position ${this.pos}`);
    }
    return expr;
  }

  // ── Tokenizer ──────────────────────────────────────────────────────────────

  private tokenize(input: string): string[] {
    const tokens: string[] = [];
    // Regex: captures operators (AND, OR, NOT), parentheses, and field:value tokens
    const re = /\bAND\b|\bOR\b|\bNOT\b|\(|\)|[\w.-]+:[\w.-]+|[\w.-]+/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(input)) !== null) {
      tokens.push(match[0]);
    }
    return tokens;
  }

  // ── Recursive descent parser ───────────────────────────────────────────────

  private peek(): string | undefined {
    return this.tokens[this.pos];
  }

  private consume(): string {
    const token = this.tokens[this.pos++];
    if (token === undefined) throw new SyntaxError('Unexpected end of query');
    return token;
  }

  private match(expected: string): boolean {
    if (this.peek() === expected) {
      this.pos++;
      return true;
    }
    return false;
  }

  /** or_expr = and_expr ('OR' and_expr)* */
  private parseOrExpr(): Expression {
    let left = this.parseAndExpr();
    while (this.peek() === 'OR') {
      this.consume(); // consume 'OR'
      const right = this.parseAndExpr();
      left = new OrExpression(left, right);
    }
    return left;
  }

  /** and_expr = not_expr ('AND' not_expr)* */
  private parseAndExpr(): Expression {
    let left = this.parseNotExpr();
    while (this.peek() === 'AND') {
      this.consume(); // consume 'AND'
      const right = this.parseNotExpr();
      left = new AndExpression(left, right);
    }
    return left;
  }

  /** not_expr = 'NOT' not_expr | primary */
  private parseNotExpr(): Expression {
    if (this.peek() === 'NOT') {
      this.consume(); // consume 'NOT'
      const inner = this.parseNotExpr();
      return new NotExpression(inner);
    }
    return this.parsePrimary();
  }

  /** primary = '(' query ')' | field_expr */
  private parsePrimary(): Expression {
    if (this.peek() === '(') {
      this.consume(); // consume '('
      const expr = this.parseOrExpr();
      if (!this.match(')')) {
        throw new SyntaxError(`Expected ')' but got "${this.peek() ?? 'end of input'}"`);
      }
      return expr;
    }

    return this.parseFieldExpr();
  }

  /** field_expr = identifier ':' value */
  private parseFieldExpr(): Expression {
    const token = this.consume();
    // field:value is already combined by the tokenizer regex ([\w.-]+:[\w.-]+)
    const colonIdx = token.indexOf(':');
    if (colonIdx === -1) {
      throw new SyntaxError(`Expected "field:value" but got "${token}"`);
    }
    const field = token.slice(0, colonIdx);
    const value = token.slice(colonIdx + 1);
    return new FieldExpression(field, value);
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Interpreter — `parseQuery` returns a predicate function.
 *
 * Rather than building an object tree, this variant builds a closure tree.
 * The result is a plain `(ctx: SearchContext) => boolean` function — no
 * intermediate object tree is retained after parsing.
 *
 * This is the idiomatic functional approach: the expression tree IS the
 * composed function. Useful when you only need to evaluate once or when
 * serializing the expression tree is not required.
 */
export type QueryPredicate = (ctx: SearchContext) => boolean;

export function parseQuery(query: string): QueryPredicate {
  const parser = new QueryParser();
  const expr = parser.parse(query);
  // Wrap the Expression object in a closure — callers work with a plain function
  return (ctx: SearchContext) => expr.interpret(ctx);
}

// ─── Search engine helper ─────────────────────────────────────────────────────

/**
 * Search — runs a query string against a collection of SearchContext records.
 * Returns only the records matching the query.
 */
export function search(records: SearchContext[], queryString: string): SearchContext[] {
  const parser = new QueryParser();
  const expr = parser.parse(queryString);
  return records.filter((record) => expr.interpret(record));
}

// ─── Demo ──────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Interpreter Pattern Demo — Search Query DSL');
  console.log('═══════════════════════════════════════════════════════');

  // Dataset: a list of issues in a project management system
  const issues: (SearchContext & { id: string; title: string })[] = [
    { id: 'ISS-001', title: 'Login page crashes on mobile', status: 'open', priority: 'high', assignee: 'alice', type: 'bug', tags: ['mobile', 'auth'] },
    { id: 'ISS-002', title: 'Add dark mode toggle', status: 'open', priority: 'low', assignee: 'bob', type: 'feature', tags: ['ui', 'accessibility'] },
    { id: 'ISS-003', title: 'API timeout under heavy load', status: 'open', priority: 'critical', assignee: 'me', type: 'bug', tags: ['backend', 'performance'] },
    { id: 'ISS-004', title: 'Fix typo in onboarding copy', status: 'closed', priority: 'low', assignee: 'charlie', type: 'chore', tags: ['content'] },
    { id: 'ISS-005', title: 'Payment gateway integration', status: 'open', priority: 'high', assignee: 'me', type: 'feature', tags: ['backend', 'payments'] },
    { id: 'ISS-006', title: 'Database migration script', status: 'in-progress', priority: 'high', assignee: 'alice', type: 'chore', tags: ['backend', 'database'] },
    { id: 'ISS-007', title: 'Accessibility audit for dashboard', status: 'open', priority: 'medium', assignee: 'bob', type: 'task', tags: ['ui', 'accessibility'] },
  ];

  const parser = new QueryParser();

  function runQuery(queryStr: string): void {
    try {
      const expr = parser.parse(queryStr);
      const results = issues.filter((issue) => expr.interpret(issue));
      console.log(`\nQuery:   "${queryStr}"`);
      console.log(`Tree:    ${expr.toString()}`);
      console.log(`Results: ${results.length === 0 ? '(none)' : results.map((i) => `${i.id} [${i.status}/${i.priority}] ${i.title}`).join('\n         ')}`);
    } catch (e) {
      console.log(`\nQuery: "${queryStr}" → ERROR: ${(e as Error).message}`);
    }
  }

  // ── Simple queries ─────────────────────────────────────────────────────────
  runQuery('status:open');
  runQuery('priority:high');
  runQuery('assignee:me');

  // ── Compound queries ───────────────────────────────────────────────────────
  runQuery('status:open AND priority:high');
  runQuery('status:open AND priority:high OR assignee:me');
  runQuery('type:bug AND status:open');

  // ── NOT queries ────────────────────────────────────────────────────────────
  runQuery('NOT status:closed');
  runQuery('status:open AND NOT priority:low');

  // ── Parenthesized queries ──────────────────────────────────────────────────
  runQuery('status:open AND (priority:high OR priority:critical)');
  runQuery('(type:bug OR type:feature) AND assignee:me');

  // ── Tags query ─────────────────────────────────────────────────────────────
  runQuery('tags:backend AND status:open');
  runQuery('tags:accessibility');

  // ── Functional variant ─────────────────────────────────────────────────────
  console.log('\n── Functional Variant ──────────────────────────────────');
  const isMyOpenBug: QueryPredicate = parseQuery('assignee:me AND type:bug AND status:open');
  const myBugs = issues.filter(isMyOpenBug);
  console.log(`\nparseQuery('assignee:me AND type:bug AND status:open')`);
  console.log(`Results: ${myBugs.map((i) => `${i.id} ${i.title}`).join(', ')}`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: New query operators (NEAR, WITHIN, etc.)');
  console.log('  are new Expression classes — parser and context unchanged.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run demo only when executed directly (not when imported by tests or examples)
const isMain = process.argv[1]?.endsWith('interpreter.ts') ||
               process.argv[1]?.endsWith('interpreter.js');
if (isMain) {
  demo().catch(console.error);
}
