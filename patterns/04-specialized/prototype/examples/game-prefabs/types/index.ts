/**
 * Game Prefab System — Shared Types
 *
 * All interfaces and type aliases used across the game-prefabs example.
 * Imported by prefabs, services, and the entry point.
 */

// ─── World ────────────────────────────────────────────────────────────────────

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type SpawnPoint = Vec3;

// ─── Enemy types ──────────────────────────────────────────────────────────────

export interface Ability {
  name: string;
  cooldownMs: number;
  damage: number;
  manaCost: number;
}

export interface Equipment {
  weapon: string;
  armor: string;
  bonusStats: Record<string, number>;
}

// ─── Item types ───────────────────────────────────────────────────────────────

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface ItemEffect {
  type: 'buff' | 'debuff' | 'heal';
  stat: string;
  magnitude: number;
  durationMs: number;
}

// ─── Registry types ───────────────────────────────────────────────────────────

/** Key used to look up a registered archetype in the factory */
export type PrefabKey = string;

/** Result produced by the factory when spawning a game object */
export interface SpawnResult {
  id: string;
  prefabKey: PrefabKey;
  spawnedAt: Vec3;
}
