/**
 * Enemy Prefab — ConcretePrototype
 *
 * Defines the two enemy archetypes used in this example:
 *   - goblinArchetype : a low-level melee scout
 *   - dragonArchetype : a high-level boss
 *
 * These are registered into the EnemyRegistry inside the prefab index.
 * The registry stores a defensive clone so the originals declared here
 * are never mutated by spawned instances.
 */

import { Enemy } from '../../../src/prototype.js';

// ── Goblin Scout Archetype ────────────────────────────────────────────────────

export const goblinArchetype = new Enemy({
  name: 'Goblin Scout',
  health: 80,
  maxHealth: 80,
  level: 3,
  position: { x: 0, y: 0, z: 0 },
  abilities: [
    { name: 'Stab', cooldownMs: 1000, damage: 12, manaCost: 0 },
    { name: 'Flee', cooldownMs: 5000, damage: 0, manaCost: 0 },
  ],
  equipment: {
    weapon: 'Rusty Dagger',
    armor: 'Leather Scraps',
    bonusStats: { agility: 5 },
  },
});

// ── Elder Dragon Archetype (Boss) ─────────────────────────────────────────────

export const dragonArchetype = new Enemy({
  name: 'Elder Dragon',
  health: 5000,
  maxHealth: 5000,
  level: 50,
  position: { x: 0, y: 0, z: 0 },
  abilities: [
    { name: 'Fireball', cooldownMs: 3000, damage: 250, manaCost: 50 },
    { name: 'Tail Sweep', cooldownMs: 8000, damage: 180, manaCost: 0 },
    { name: 'Flight', cooldownMs: 15000, damage: 0, manaCost: 30 },
  ],
  equipment: {
    weapon: 'Dragon Claws',
    armor: 'Dragon Scales',
    bonusStats: { strength: 100, defense: 80, fireResist: 200 },
  },
  isBoss: true,
});
