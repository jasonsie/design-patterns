/**
 * Prefabs Index — re-exports and pre-built registries
 *
 * This module:
 *  1. Re-exports every archetype for consumers who need direct access.
 *  2. Builds and exports the singleton EnemyRegistry and ItemRegistry with all
 *     archetypes already registered, so services only need to import these two
 *     objects rather than wiring everything up themselves.
 */

export { goblinArchetype, dragonArchetype } from './enemy.prefab.js';
export { playerArchetype } from './player.prefab.js';
export { healthPotionArchetype, fireStaffArchetype } from './item.prefab.js';

import { EnemyRegistry, ItemRegistry } from '../../../src/prototype.js';
import { goblinArchetype, dragonArchetype } from './enemy.prefab.js';
import { playerArchetype } from './player.prefab.js';
import { healthPotionArchetype, fireStaffArchetype } from './item.prefab.js';

// ── Enemy registry ────────────────────────────────────────────────────────────

export const enemyRegistry = new EnemyRegistry();
enemyRegistry.register('goblin', goblinArchetype);
enemyRegistry.register('dragon', dragonArchetype);
enemyRegistry.register('player', playerArchetype);

// ── Item registry ─────────────────────────────────────────────────────────────

export const itemRegistry = new ItemRegistry();
itemRegistry.register('health-potion', healthPotionArchetype);
itemRegistry.register('fire-staff', fireStaffArchetype);
