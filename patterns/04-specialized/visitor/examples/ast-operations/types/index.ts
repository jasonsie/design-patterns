/**
 * AST Operations — Shared Types
 *
 * All interfaces and type aliases used across nodes, visitors, and services.
 * Importing from this module keeps the rest of the example free of circular deps.
 */

export type { NodeKind, BinaryOperator, ASTNode, ASTVisitor, InferredType } from '../../../src/visitor.js';
