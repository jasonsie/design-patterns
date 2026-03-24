/**
 * GameObjectFactory — Orchestrates clone-based spawning
 *
 * This service wraps the EnemyRegistry and ItemRegistry and provides
 * higher-level spawning methods used by the game scenes:
 *
 *   - spawnEnemyAt(key, pos)       : clone an enemy archetype and place it
 *   - spawnEnemyPack(key, points)  : clone the same archetype at many positions
 *   - spawnLoot(keys)              : clone a list of item archetypes
 *
 * The factory is intentionally thin: all deep-clone logic lives in Enemy/Item.
 * This class adds only domain-level convenience (pack spawning, loot tables).
 */

import { Enemy, Item } from '../../../src/prototype.js';
import { enemyRegistry, itemRegistry } from '../prefabs/index.js';
import type { SpawnPoint } from '../types/index.js';

export class GameObjectFactory {
  /**
   * Spawn a single enemy clone at the given world position.
   * The registry's `spawn()` calls `archetype.clone()` internally.
   */
  spawnEnemyAt(prefabKey: string, pos: SpawnPoint): Enemy {
    return enemyRegistry.spawn(prefabKey).spawnAt(pos.x, pos.y, pos.z);
  }

  /**
   * Spawn the same enemy archetype at every position in `spawnPoints`.
   * Each clone is fully independent — mutating one never affects the others.
   */
  spawnEnemyPack(prefabKey: string, spawnPoints: SpawnPoint[]): Enemy[] {
    return spawnPoints.map((pos, i) => {
      const enemy = this.spawnEnemyAt(prefabKey, pos);
      enemy.name = `${enemy.name} #${i + 1}`;
      return enemy;
    });
  }

  /**
   * Spawn a list of item clones from the item registry.
   * Typically used to populate a loot drop table after a combat encounter.
   */
  spawnLoot(prefabKeys: string[]): Item[] {
    return prefabKeys.map((key) => itemRegistry.spawn(key));
  }
}
