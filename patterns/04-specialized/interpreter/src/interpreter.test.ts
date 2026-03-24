import { describe, it, expect } from 'vitest';
import {
  FieldExpression,
  AndExpression,
  OrExpression,
  NotExpression,
  QueryParser,
  search,
  parseQuery,
  type SearchContext,
  type Expression,
} from './interpreter.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const openHighBug: SearchContext = {
  status: 'open',
  priority: 'high',
  assignee: 'alice',
  type: 'bug',
  tags: ['backend', 'auth'],
};

const closedLowFeature: SearchContext = {
  status: 'closed',
  priority: 'low',
  assignee: 'bob',
  type: 'feature',
  tags: ['ui'],
};

const openCriticalMe: SearchContext = {
  status: 'open',
  priority: 'critical',
  assignee: 'me',
  type: 'bug',
  tags: ['backend', 'performance'],
};

const inProgressHighChore: SearchContext = {
  status: 'in-progress',
  priority: 'high',
  assignee: 'charlie',
  type: 'chore',
  tags: ['backend'],
};

const dataset: SearchContext[] = [openHighBug, closedLowFeature, openCriticalMe, inProgressHighChore];

// ─── Test 1: Terminal Expressions — FieldExpression ───────────────────────────

describe('Interpreter: FieldExpression — terminal expression matching', () => {
  it('matches when field value equals target (case-insensitive)', () => {
    const expr = new FieldExpression('status', 'open');
    expect(expr.interpret(openHighBug)).toBe(true);
    expect(expr.interpret(closedLowFeature)).toBe(false);
  });

  it('is case-insensitive for field values', () => {
    const expr = new FieldExpression('status', 'OPEN');
    expect(expr.interpret(openHighBug)).toBe(true);
  });

  it('returns false when field does not exist on context', () => {
    const expr = new FieldExpression('nonexistent', 'value');
    expect(expr.interpret(openHighBug)).toBe(false);
  });

  it('matches tags array with inclusion check', () => {
    const expr = new FieldExpression('tags', 'backend');
    expect(expr.interpret(openHighBug)).toBe(true);  // has 'backend'
    expect(expr.interpret(closedLowFeature)).toBe(false); // only 'ui'
  });

  it('matches tags case-insensitively', () => {
    const expr = new FieldExpression('tags', 'BACKEND');
    expect(expr.interpret(openHighBug)).toBe(true);
  });

  it('matches title using substring search', () => {
    const ctx: SearchContext = { ...openHighBug, title: 'Login crash on mobile' };
    const exact = new FieldExpression('title', 'crash');
    const missing = new FieldExpression('title', 'payment');
    expect(exact.interpret(ctx)).toBe(true);
    expect(missing.interpret(ctx)).toBe(false);
  });

  it('toString returns "field:value" format', () => {
    const expr = new FieldExpression('status', 'open');
    expect(expr.toString()).toBe('status:open');
  });

  it('matches priority and type fields correctly', () => {
    expect(new FieldExpression('priority', 'high').interpret(openHighBug)).toBe(true);
    expect(new FieldExpression('type', 'bug').interpret(openHighBug)).toBe(true);
    expect(new FieldExpression('assignee', 'alice').interpret(openHighBug)).toBe(true);
  });
});

// ─── Test 2: Nonterminal Expressions — AND, OR, NOT ───────────────────────────

describe('Interpreter: AndExpression, OrExpression, NotExpression — nonterminal', () => {
  const isOpen = new FieldExpression('status', 'open');
  const isHighPriority = new FieldExpression('priority', 'high');
  const isBug = new FieldExpression('type', 'bug');
  const isClosed = new FieldExpression('status', 'closed');

  it('AndExpression returns true only when both sides match', () => {
    const expr = new AndExpression(isOpen, isHighPriority);
    expect(expr.interpret(openHighBug)).toBe(true);
    expect(expr.interpret(openCriticalMe)).toBe(false); // open but not high
    expect(expr.interpret(closedLowFeature)).toBe(false); // neither
  });

  it('OrExpression returns true when either side matches', () => {
    const expr = new OrExpression(isOpen, isClosed);
    expect(expr.interpret(openHighBug)).toBe(true);    // open
    expect(expr.interpret(closedLowFeature)).toBe(true); // closed
    expect(expr.interpret(inProgressHighChore)).toBe(false); // neither
  });

  it('NotExpression inverts the result', () => {
    const expr = new NotExpression(isClosed);
    expect(expr.interpret(openHighBug)).toBe(true);    // not closed → true
    expect(expr.interpret(closedLowFeature)).toBe(false); // is closed → false
  });

  it('AndExpression short-circuits: right not evaluated when left is false', () => {
    let rightEvaluated = false;
    const lazyRight: Expression = {
      interpret() { rightEvaluated = true; return true; },
      toString() { return 'lazy'; },
    };
    const expr = new AndExpression({ interpret: () => false, toString: () => 'false' }, lazyRight);
    expr.interpret(openHighBug);
    expect(rightEvaluated).toBe(false);
  });

  it('OrExpression short-circuits: right not evaluated when left is true', () => {
    let rightEvaluated = false;
    const lazyRight: Expression = {
      interpret() { rightEvaluated = true; return false; },
      toString() { return 'lazy'; },
    };
    const expr = new OrExpression({ interpret: () => true, toString: () => 'true' }, lazyRight);
    expr.interpret(openHighBug);
    expect(rightEvaluated).toBe(false);
  });

  it('toString produces readable nested form', () => {
    const expr = new AndExpression(isOpen, new OrExpression(isHighPriority, isBug));
    expect(expr.toString()).toBe('(status:open AND (priority:high OR type:bug))');
  });

  it('complex nested expression: (open AND high) OR (closed AND bug)', () => {
    const expr = new OrExpression(
      new AndExpression(isOpen, isHighPriority),
      new AndExpression(isClosed, isBug),
    );
    expect(expr.interpret(openHighBug)).toBe(true);     // open AND high
    expect(expr.interpret(closedLowFeature)).toBe(false); // closed but not bug
    expect(expr.interpret(openCriticalMe)).toBe(false); // open but not high
  });

  it('double NOT (NOT NOT x) returns original result', () => {
    const doubleNot = new NotExpression(new NotExpression(isOpen));
    expect(doubleNot.interpret(openHighBug)).toBe(true);
    expect(doubleNot.interpret(closedLowFeature)).toBe(false);
  });
});

// ─── Test 3: QueryParser and search() ─────────────────────────────────────────

describe('Interpreter: QueryParser — parses DSL strings into Expression trees', () => {
  const parser = new QueryParser();

  it('parses a simple field:value query', () => {
    const expr = parser.parse('status:open');
    expect(expr.interpret(openHighBug)).toBe(true);
    expect(expr.interpret(closedLowFeature)).toBe(false);
  });

  it('parses AND query: "status:open AND priority:high"', () => {
    const expr = parser.parse('status:open AND priority:high');
    expect(expr.interpret(openHighBug)).toBe(true);
    expect(expr.interpret(openCriticalMe)).toBe(false); // open but not high
  });

  it('parses OR query: "status:open OR status:closed"', () => {
    const expr = parser.parse('status:open OR status:closed');
    expect(expr.interpret(openHighBug)).toBe(true);
    expect(expr.interpret(closedLowFeature)).toBe(true);
    expect(expr.interpret(inProgressHighChore)).toBe(false);
  });

  it('parses NOT query: "NOT status:closed"', () => {
    const expr = parser.parse('NOT status:closed');
    expect(expr.interpret(openHighBug)).toBe(true);
    expect(expr.interpret(closedLowFeature)).toBe(false);
  });

  it('parses parenthesized query: "status:open AND (priority:high OR priority:critical)"', () => {
    const expr = parser.parse('status:open AND (priority:high OR priority:critical)');
    expect(expr.interpret(openHighBug)).toBe(true);      // open + high
    expect(expr.interpret(openCriticalMe)).toBe(true);   // open + critical
    expect(expr.interpret(inProgressHighChore)).toBe(false); // not open
  });

  it('respects AND precedence over OR: "a OR b AND c" = "a OR (b AND c)"', () => {
    // "open OR high AND bug" means "open OR (high AND bug)"
    const expr = parser.parse('status:open OR priority:high AND type:bug');
    // openHighBug: open=true → true (short-circuit)
    expect(expr.interpret(openHighBug)).toBe(true);
    // inProgressHighChore: open=false, high=true, bug=false → false OR (true AND false) = false
    expect(expr.interpret(inProgressHighChore)).toBe(false);
  });

  it('parses tags query: "tags:backend"', () => {
    const results = search(dataset, 'tags:backend');
    expect(results).toContain(openHighBug);
    expect(results).toContain(openCriticalMe);
    expect(results).toContain(inProgressHighChore);
    expect(results).not.toContain(closedLowFeature);
  });

  it('throws SyntaxError for malformed query with extra tokens', () => {
    expect(() => parser.parse('status:open extra')).toThrow(SyntaxError);
  });

  it('throws SyntaxError for unclosed parenthesis', () => {
    expect(() => parser.parse('status:open AND (priority:high')).toThrow(SyntaxError);
  });

  it('search() filters records with AND compound query', () => {
    const results = search(dataset, 'status:open AND type:bug');
    expect(results).toContain(openHighBug);
    expect(results).toContain(openCriticalMe);
    expect(results).not.toContain(closedLowFeature);
    expect(results).not.toContain(inProgressHighChore);
  });

  it('parseQuery() returns a predicate function that works like the parser', () => {
    const predicate = parseQuery('assignee:me AND status:open');
    expect(predicate(openCriticalMe)).toBe(true);
    expect(predicate(openHighBug)).toBe(false);
    expect(predicate(closedLowFeature)).toBe(false);
  });

  it('Expression tree can be built manually and produces correct results', () => {
    // Same as "status:open AND priority:high" built manually
    const expr: Expression = new AndExpression(
      new FieldExpression('status', 'open'),
      new FieldExpression('priority', 'high'),
    );
    const parsed = parser.parse('status:open AND priority:high');
    for (const record of dataset) {
      expect(expr.interpret(record)).toBe(parsed.interpret(record));
    }
  });
});
