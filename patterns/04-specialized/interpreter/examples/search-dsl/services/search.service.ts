/**
 * SearchService — orchestrates parsing and querying.
 *
 * Wraps QueryParser and the functional parseQuery/search helpers from the
 * core implementation and provides a typed, domain-oriented API for the
 * search-dsl example.
 */

import { QueryParser, parseQuery, search } from '../../../src/interpreter.js';
import type { Issue } from '../types/index.js';
import type { Expression, SearchContext, QueryPredicate } from '../types/index.js';

export { QueryParser };

// ─── SearchService ────────────────────────────────────────────────────────────

/**
 * SearchService — stateless helper that wraps parser + search utilities.
 *
 * All methods are static so callers never need to instantiate the service.
 */
export class SearchService {
  private static readonly parser = new QueryParser();

  /**
   * Parse a DSL query string into an Expression tree.
   * @throws {SyntaxError} if the query is malformed
   */
  static parse(query: string): Expression {
    return SearchService.parser.parse(query);
  }

  /**
   * Run a DSL query against a collection of Issues.
   * Returns only the matching records.
   */
  static query(issues: Issue[], queryString: string): Issue[] {
    return search(issues as SearchContext[], queryString) as Issue[];
  }

  /**
   * Compile a DSL query string into a reusable predicate function.
   * Useful for functional filter pipelines.
   */
  static compile(queryString: string): QueryPredicate {
    return parseQuery(queryString);
  }
}
