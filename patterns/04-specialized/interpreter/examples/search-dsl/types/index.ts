/**
 * Search DSL — Shared Types
 *
 * All interfaces and types used across the search-dsl example.
 * Imports core types from the interpreter implementation and extends them
 * with domain-specific types for project issue tracking.
 */

export type { Expression, SearchContext, QueryPredicate } from '../../../src/interpreter.js';

// ─── Domain Types ─────────────────────────────────────────────────────────────

export type IssueStatus = 'open' | 'closed' | 'in-progress';
export type IssuePriority = 'low' | 'medium' | 'high' | 'critical';
export type IssueType = 'bug' | 'feature' | 'chore' | 'task';

/**
 * Issue — a concrete domain record that implements SearchContext.
 *
 * Represents a project management issue that can be queried
 * via the search DSL.
 */
export interface Issue {
  readonly id: string;
  readonly title: string;
  readonly status: IssueStatus;
  readonly priority: IssuePriority;
  readonly assignee: string;
  readonly type: IssueType;
  readonly tags: readonly string[];
}
