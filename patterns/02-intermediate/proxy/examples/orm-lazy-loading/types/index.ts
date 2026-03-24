/**
 * ORM Lazy-Loading — shared types and interfaces.
 *
 * All interfaces in this file are consumed by proxies, services, and the entry point.
 * They deliberately do not import from concrete classes to avoid circular dependencies.
 */

import type { RealUser } from '../../../src/proxy.js';

// ─── Re-export domain value objects from the core implementation ──────────────

export type { Post, User, UserRepository } from '../../../src/proxy.js';
export type { RealUser };

// ─── Seed data types ──────────────────────────────────────────────────────────

export interface UserSeed {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

export interface QueryStats {
  count: number;
  reset(): void;
  increment(): void;
}

// ─── Factory function type ────────────────────────────────────────────────────

/** Shape returned by createQueryStats — used by services and the entry point */
export interface QueryTracker {
  readonly stats: QueryStats;
  getCount(): number;
  resetCount(): void;
}
