/**
 * Interpreter Pattern — Real-World Example
 * Domain: Search Query DSL (Project Issue Tracker)
 *
 * Run: npx tsx patterns/04-specialized/interpreter/examples/search-dsl/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Interpreter):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   function filterIssues(issues, filters) {
 *     return issues.filter(issue => {
 *       if (filters.status && issue.status !== filters.status) return false;
 *       if (filters.priority && issue.priority !== filters.priority) return false;
 *       if (filters.assignee && issue.assignee !== filters.assignee) return false;
 *       // Adding "OR" logic between filters? Combinatorial explosion.
 *       // Supporting "NOT"? Another flag for each field.
 *       // Supporting parentheses? Impossible without a proper parser.
 *       return true;
 *     });
 *   }
 *
 * Users want: "status:open AND (priority:high OR assignee:me) AND NOT type:chore"
 * A hard-coded filter object cannot express arbitrary boolean logic.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Interpreter pattern):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   const results = SearchService.query(issues, 'status:open AND (priority:high OR assignee:me)');
 *
 * Each grammar rule (AND, OR, NOT, field:value) maps to one Expression class.
 * New operators are new classes — the parser and existing classes are untouched.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { SearchService } from './services/index.js';
import { AndExpression, FieldExpression, WildcardExpression } from './expressions/index.js';
import type { Expression, QueryPredicate } from './types/index.js';
import { ISSUES, printHeader, printResults, printIssue } from './utils/index.js';

// ─── Entry Point ──────────────────────────────────────────────────────────────

function main(): void {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Interpreter Example — Search Query DSL');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`\nDataset: ${ISSUES.length} issues`);

  // ── 1. Simple Queries ──────────────────────────────────────────────────────
  printHeader('1. Simple Queries');

  printResults('status:open',     SearchService.query(ISSUES, 'status:open'));
  printResults('priority:high',   SearchService.query(ISSUES, 'priority:high'));
  printResults('assignee:me',     SearchService.query(ISSUES, 'assignee:me'));
  printResults('type:bug',        SearchService.query(ISSUES, 'type:bug'));

  // ── 2. AND Queries ─────────────────────────────────────────────────────────
  printHeader('2. AND Queries');

  printResults(
    'status:open AND priority:high',
    SearchService.query(ISSUES, 'status:open AND priority:high'),
  );
  printResults(
    'assignee:me AND status:open AND type:bug',
    SearchService.query(ISSUES, 'assignee:me AND status:open AND type:bug'),
  );

  // ── 3. OR Queries ──────────────────────────────────────────────────────────
  printHeader('3. OR Queries');

  printResults(
    'priority:high OR priority:critical',
    SearchService.query(ISSUES, 'priority:high OR priority:critical'),
  );
  printResults(
    'type:bug OR type:feature',
    SearchService.query(ISSUES, 'type:bug OR type:feature'),
  );

  // ── 4. NOT Queries ─────────────────────────────────────────────────────────
  printHeader('4. NOT Queries');

  printResults(
    'NOT status:closed',
    SearchService.query(ISSUES, 'NOT status:closed'),
  );
  printResults(
    'status:open AND NOT priority:low',
    SearchService.query(ISSUES, 'status:open AND NOT priority:low'),
  );

  // ── 5. Complex Parenthesized Queries ───────────────────────────────────────
  printHeader('5. Complex Parenthesized Queries');

  printResults(
    'status:open AND (priority:high OR priority:critical)',
    SearchService.query(ISSUES, 'status:open AND (priority:high OR priority:critical)'),
  );
  printResults(
    'assignee:me AND status:open AND NOT priority:low',
    SearchService.query(ISSUES, 'assignee:me AND status:open AND NOT priority:low'),
  );
  printResults(
    'tags:backend AND status:open AND NOT type:chore',
    SearchService.query(ISSUES, 'tags:backend AND status:open AND NOT type:chore'),
  );

  // ── 6. Expression Tree Visualization ──────────────────────────────────────
  printHeader('6. Expression Tree Visualization');

  const complexQuery = 'status:open AND (priority:high OR assignee:me) AND NOT type:chore';
  const tree: Expression = SearchService.parse(complexQuery);

  console.log(`\n  Query: "${complexQuery}"`);
  console.log(`  Tree:  ${tree.toString()}`);
  const treeResults = ISSUES.filter((i) => tree.interpret(i));
  treeResults.forEach(printIssue);

  // ── 7. Manually Composed Expression Tree ──────────────────────────────────
  printHeader('7. Manually Composed Expression Tree (OOP)');
  console.log('  Building "status:open AND priority:high" from Expression classes:');

  const manualExpr: Expression = new AndExpression(
    new FieldExpression('status', 'open'),
    new FieldExpression('priority', 'high'),
  );

  console.log(`\n  Tree: ${manualExpr.toString()}`);
  ISSUES.filter((i) => manualExpr.interpret(i)).forEach(printIssue);

  // ── 8. Functional Variant ──────────────────────────────────────────────────
  printHeader('8. Functional Variant (compile → predicate)');

  const isMyOpenWork: QueryPredicate = SearchService.compile('assignee:me AND status:open');
  console.log('\n  compile("assignee:me AND status:open"):');
  ISSUES.filter(isMyOpenWork).forEach(printIssue);

  // Compose predicates functionally
  const isHighOrCritical: QueryPredicate = SearchService.compile('priority:high OR priority:critical');
  const isBackend: QueryPredicate = SearchService.compile('tags:backend');
  const isActionableBackend = (i: (typeof ISSUES)[number]): boolean =>
    isHighOrCritical(i) && isBackend(i) && i.status !== 'closed';

  console.log('\n  Functionally composed: (high OR critical) AND backend AND not closed:');
  ISSUES.filter(isActionableBackend).forEach(printIssue);

  // ── 9. Extending the DSL — WildcardExpression ──────────────────────────────
  printHeader('9. Extending the DSL — WildcardExpression');
  console.log('  New expression class added without modifying existing ones.');
  console.log('  WildcardExpression: "status:in*" matches "in-progress", "in-review", etc.');

  const inProgressHighPriority: Expression = new AndExpression(
    new WildcardExpression('status', 'in*'),
    new FieldExpression('priority', 'high'),
  );

  console.log(`\n  status:in* AND priority:high → ${inProgressHighPriority.toString()}`);
  ISSUES.filter((i) => inProgressHighPriority.interpret(i)).forEach(printIssue);

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Summary:');
  console.log('  - Grammar: field:value, AND, OR, NOT, parentheses');
  console.log('  - QueryParser tokenizes + recursive-descent parses');
  console.log('  - Each Expression class = one grammar rule');
  console.log('  - WildcardExpression added without touching parser or existing classes');
  console.log('  - compile() composes the tree into a plain predicate function');
  console.log('═══════════════════════════════════════════════════════');
}

main();
