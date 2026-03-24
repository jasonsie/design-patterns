/**
 * Item Prefab — ConcretePrototype
 *
 * Defines the loot item archetypes used in this example:
 *   - healthPotionArchetype : a stackable consumable that restores health
 *   - fireStaffArchetype    : a rare weapon with a fire buff effect
 *
 * These are registered into the ItemRegistry inside the prefab index.
 */

import { Item } from '../../../src/prototype.js';

// ── Health Potion Archetype ───────────────────────────────────────────────────

export const healthPotionArchetype = new Item({
  name: 'Health Potion',
  rarity: 'common',
  stats: { healAmount: 50 },
  effects: [{ type: 'heal', stat: 'health', magnitude: 50, durationMs: 0 }],
  stackable: true,
  quantity: 1,
});

// ── Staff of Flames Archetype ─────────────────────────────────────────────────

export const fireStaffArchetype = new Item({
  name: 'Staff of Flames',
  rarity: 'rare',
  stats: { spellPower: 45, fireDamage: 30, mana: 20 },
  effects: [{ type: 'buff', stat: 'fireDamage', magnitude: 15, durationMs: 5000 }],
  stackable: false,
  quantity: 1,
});
