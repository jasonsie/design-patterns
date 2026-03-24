/**
 * Utils — display helpers for the search-dsl example.
 */

import type { Issue } from '../types/index.js';

// ─── Dataset ──────────────────────────────────────────────────────────────────

/**
 * ISSUES — the shared dataset used across all demo sections.
 *
 * Represents a realistic project management backlog with diverse
 * statuses, priorities, assignees, types, and tags.
 */
export const ISSUES: Issue[] = [
  {
    id: 'ISS-001',
    title: 'Login page crashes on mobile',
    status: 'open',
    priority: 'high',
    assignee: 'alice',
    type: 'bug',
    tags: ['mobile', 'auth'],
  },
  {
    id: 'ISS-002',
    title: 'Add dark mode toggle',
    status: 'open',
    priority: 'low',
    assignee: 'bob',
    type: 'feature',
    tags: ['ui', 'accessibility'],
  },
  {
    id: 'ISS-003',
    title: 'API timeout under heavy load',
    status: 'open',
    priority: 'critical',
    assignee: 'me',
    type: 'bug',
    tags: ['backend', 'performance'],
  },
  {
    id: 'ISS-004',
    title: 'Fix typo in onboarding copy',
    status: 'closed',
    priority: 'low',
    assignee: 'charlie',
    type: 'chore',
    tags: ['content'],
  },
  {
    id: 'ISS-005',
    title: 'Payment gateway integration',
    status: 'open',
    priority: 'high',
    assignee: 'me',
    type: 'feature',
    tags: ['backend', 'payments'],
  },
  {
    id: 'ISS-006',
    title: 'Database migration script',
    status: 'in-progress',
    priority: 'high',
    assignee: 'alice',
    type: 'chore',
    tags: ['backend', 'database'],
  },
  {
    id: 'ISS-007',
    title: 'Accessibility audit',
    status: 'open',
    priority: 'medium',
    assignee: 'bob',
    type: 'task',
    tags: ['ui', 'accessibility'],
  },
  {
    id: 'ISS-008',
    title: 'Rate limiting for public API',
    status: 'open',
    priority: 'high',
    assignee: 'charlie',
    type: 'task',
    tags: ['backend', 'security'],
  },
];

// ─── Display Helpers ──────────────────────────────────────────────────────────

/**
 * Print a section header to stdout.
 */
export function printHeader(title: string): void {
  console.log(`\n── ${title} ${'─'.repeat(Math.max(0, 52 - title.length))}`);
}

/**
 * Print a query label, the DSL string, matching results, and a count.
 */
export function printResults(query: string, results: Issue[]): void {
  console.log(`\n  Query: "${query}"`);
  if (results.length === 0) {
    console.log('  Results: (none)');
  } else {
    results.forEach((i) =>
      console.log(`    ${i.id}  [${i.status}/${i.priority}/${i.type}]  ${i.title}`),
    );
    console.log(`  → ${results.length} result(s)`);
  }
}

/**
 * Print a single issue line.
 */
export function printIssue(issue: Issue): void {
  console.log(`    ${issue.id}  [${issue.status}/${issue.priority}]  ${issue.title}`);
}
