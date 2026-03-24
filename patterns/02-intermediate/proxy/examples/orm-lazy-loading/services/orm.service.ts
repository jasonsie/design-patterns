/**
 * OrmService — simulates a database layer for the lazy-loading demo.
 *
 * In a real application this would wrap a connection pool (pg, Prisma, TypeORM, …).
 * Here it uses in-memory seed data with a configurable query counter so the demo
 * can measure exactly how many DB round-trips each proxy strategy triggers.
 *
 * Two helpers are exported alongside the class:
 *   - SEED_USERS  — the raw user rows (used by the entry point to build proxies)
 *   - SEED_POSTS  — the post rows keyed by user id
 */

import { RealUser } from '../../../src/proxy.js';
import type { Post, User, UserRepository } from '../types/index.js';

// ─── Seed data ─────────────────────────────────────────────────────────────────

export const SEED_USERS = [
  { id: 'u-001', name: 'Alice Chen',  email: 'alice@example.com' },
  { id: 'u-002', name: 'Bob Tanaka',  email: 'bob@example.com' },
  { id: 'u-003', name: 'Carol Kim',   email: 'carol@example.com' },
] as const;

export const SEED_POSTS: Record<string, Post[]> = {
  'u-001': [
    {
      id: 'p-1',
      title: 'Builder Pattern Deep Dive',
      content: 'Separating construction from representation...',
      publishedAt: new Date('2024-01-10'),
    },
    {
      id: 'p-2',
      title: 'TypeScript Generics',
      content: 'Understanding type parameters...',
      publishedAt: new Date('2024-02-20'),
    },
    {
      id: 'p-3',
      title: 'Clean Architecture',
      content: 'Dependency inversion in practice...',
      publishedAt: new Date('2024-03-05'),
    },
  ],
  'u-002': [
    {
      id: 'p-4',
      title: 'Observer Pattern',
      content: 'Event-driven design...',
      publishedAt: new Date('2024-01-25'),
    },
  ],
  'u-003': [
    {
      id: 'p-5',
      title: 'Proxy Pattern',
      content: 'Control access to objects...',
      publishedAt: new Date('2024-02-10'),
    },
    {
      id: 'p-6',
      title: 'Decorator Pattern',
      content: 'Wrapping behavior transparently...',
      publishedAt: new Date('2024-03-15'),
    },
  ],
};

// ─── OrmService ────────────────────────────────────────────────────────────────

/**
 * OrmService implements UserRepository and acts as the "real subject" data layer.
 *
 * It tracks every query via an injected counter function so the calling demo
 * can assert the exact number of DB round-trips without inspecting internals.
 */
export class OrmService implements UserRepository {
  constructor(private readonly onQuery: () => void) {}

  async findById(id: string): Promise<RealUser | undefined> {
    this.onQuery();
    const data = SEED_USERS.find(u => u.id === id);
    if (!data) return undefined;
    console.log(`  [DB] SELECT * FROM users WHERE id = '${id}'  -> 1 row`);
    return new RealUser(data.id, data.name, data.email, this);
  }

  async findPostsByUserId(userId: string): Promise<Post[]> {
    this.onQuery();
    // Simulate a 20 ms database round-trip
    await new Promise<void>(resolve => setTimeout(resolve, 20));
    const posts = SEED_POSTS[userId] ?? [];
    console.log(
      `  [DB] SELECT * FROM posts WHERE user_id = '${userId}'  -> ${posts.length} rows`,
    );
    return posts;
  }
}

// ─── Query tracker factory ──────────────────────────────────────────────────────

/**
 * createQueryTracker — creates a shared query counter and returns the OrmService
 * wired up to it, plus helpers to read and reset the count.
 *
 * Usage:
 *   const { db, getCount, resetCount } = createQueryTracker();
 */
export function createQueryTracker(): {
  db: OrmService;
  getCount: () => number;
  resetCount: () => void;
} {
  let count = 0;
  const db = new OrmService(() => { count++; });
  return {
    db,
    getCount: () => count,
    resetCount: () => { count = 0; },
  };
}
