/**
 * Expressions — barrel re-export.
 *
 * All expression types used in the search-dsl example:
 *   - FieldExpression     : TerminalExpression (exact / array / substring)
 *   - NotExpression       : NonterminalExpression (negation)
 *   - AndExpression       : NonterminalExpression (logical AND)
 *   - OrExpression        : NonterminalExpression (logical OR)
 *   - WildcardExpression  : Domain extension (prefix wildcard match)
 */
export { FieldExpression, NotExpression, WildcardExpression } from './term.expression.js';
export { AndExpression } from './and.expression.js';
export { OrExpression } from './or.expression.js';
