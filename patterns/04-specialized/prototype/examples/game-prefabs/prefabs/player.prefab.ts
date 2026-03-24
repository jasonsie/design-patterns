/**
 * Player Prefab — ConcretePrototype
 *
 * Defines the default player character archetype.
 * In a real engine this would hold a fully configured character prefab
 * (model references, animation state machine, controller settings).
 * Here it reuses the Enemy class to keep the example self-contained —
 * both share the same Cloneable<T> contract.
 */

import { Enemy } from '../../../src/prototype.js';

// ── Default Player Character Archetype ────────────────────────────────────────

export const playerArchetype = new Enemy({
  name: 'Hero',
  health: 200,
  maxHealth: 200,
  level: 1,
  position: { x: 0, y: 0, z: 0 },
  abilities: [
    { name: 'Slash', cooldownMs: 800, damage: 20, manaCost: 0 },
    { name: 'Shield Block', cooldownMs: 3000, damage: 0, manaCost: 10 },
  ],
  equipment: {
    weapon: 'Iron Sword',
    armor: 'Chain Mail',
    bonusStats: { strength: 10, vitality: 15 },
  },
});
