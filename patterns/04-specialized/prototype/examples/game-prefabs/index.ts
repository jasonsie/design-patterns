/**
 * Prototype Pattern — Game Engine Prefab System
 *
 * Run: npx tsx patterns/prototype/examples/game-prefabs/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Prototype):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   function spawnGoblin(x: number, y: number): Enemy {
 *     const enemy = new Enemy();
 *     enemy.loadModel('goblin-rig.glb');    // disk I/O
 *     enemy.applyAnimations(animBank);       // CPU-heavy
 *     enemy.computeNavMesh();               // expensive pathfinding setup
 *     enemy.setPosition(x, y);
 *     return enemy;
 *   }
 *
 * Spawning 50 goblins means running all that initialization 50 times, even
 * though each goblin is identical except for its position.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Prototype):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   const goblinArchetype = buildGoblinArchetype(); // expensive — once
 *   registry.register('goblin', goblinArchetype);
 *
 *   for (const pos of spawnPoints) {
 *     const goblin = factory.spawnEnemyAt('goblin', pos);
 *     // clone() copies data — no model loading, no nav mesh
 *   }
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { GameObjectFactory } from './services/index.js';
import { itemRegistry } from './prefabs/index.js';
import { printSection, printSubSection } from './utils/index.js';

function main(): void {
  const factory = new GameObjectFactory();

  printSection('Prototype Pattern — Game Engine Prefab System');

  // ── Scene 1: Dungeon Room — Goblin Patrol Pack ───────────────────────────────

  printSubSection('Scene 1: Dungeon Room — Spawn a goblin patrol pack');

  const goblinSpawnPoints = [
    { x: 10, y: 0, z: 15 },
    { x: 12, y: 0, z: 15 },
    { x: 14, y: 0, z: 15 },
    { x: 11, y: 0, z: 17 },
    { x: 13, y: 0, z: 17 },
  ];

  const goblinPack = factory.spawnEnemyPack('goblin', goblinSpawnPoints);
  goblinPack.forEach((g) => console.log(`  Spawned: ${g.toString()}`));

  // ── Scene 2: Boss Chamber — Elder Dragon ─────────────────────────────────────

  printSubSection('Scene 2: Boss Chamber — Spawn Elder Dragon');

  const bossInstance = factory.spawnEnemyAt('dragon', { x: 0, y: 10, z: 50 });
  console.log(`  Spawned: ${bossInstance.toString()}`);
  console.log(`  Is boss: ${bossInstance.isBoss}`);
  console.log(`  Abilities: ${bossInstance.abilities.map((a) => a.name).join(', ')}`);

  // ── Scene 3: Deep Clone Independence Proof ────────────────────────────────────

  printSubSection('Scene 3: Deep clone independence — mutate one goblin');

  const g1 = goblinPack[0];
  const g2 = goblinPack[1];

  console.log(`  Before mutation — g1 hp: ${g1.health}, g2 hp: ${g2.health}`);
  console.log(`  Before mutation — g1 abilities: ${g1.abilities.length}, g2 abilities: ${g2.abilities.length}`);

  // Battle: g1 takes damage and gains a rage ability
  g1.takeDamage(45);
  g1.learnAbility({ name: 'Enrage', cooldownMs: 0, damage: 25, manaCost: 0 });
  g1.equipment.bonusStats['rage'] = 10;

  console.log(`\n  After mutating g1:`);
  console.log(`    g1 hp: ${g1.health}, abilities: ${g1.abilities.length}, rage bonus: ${g1.equipment.bonusStats['rage']}`);
  console.log(`    g2 hp: ${g2.health}, abilities: ${g2.abilities.length}, rage bonus: ${g2.equipment.bonusStats['rage'] ?? 'undefined'}`);

  // Spawn a fresh goblin from the archetype — registry is pristine
  const freshGoblin = factory.spawnEnemyAt('goblin', { x: 0, y: 0, z: 0 });
  console.log(`\n  Fresh spawn from archetype:`);
  console.log(`    hp: ${freshGoblin.health}, abilities: ${freshGoblin.abilities.length}, rage bonus: ${freshGoblin.equipment.bonusStats['rage'] ?? 'undefined'}`);
  console.log('  Archetype is pristine — Prototype pattern preserved it.');

  // ── Scene 4: Loot Drops ───────────────────────────────────────────────────────

  printSubSection('Scene 4: Loot drops — items cloned from templates');

  const lootDrops = factory.spawnLoot([
    'health-potion',
    'health-potion',
    'fire-staff',
  ]);

  // The fire staff drop is a legendary upgrade — only this instance is affected
  const staffDrop = lootDrops[2];
  staffDrop.upgradeRarity('legendary');
  staffDrop.stats['spellPower'] += 30;

  lootDrops.forEach((item) => console.log(`  Loot: ${item.toString()}`));

  // The template in the registry is completely unaffected
  const templateStaff = itemRegistry.spawn('fire-staff');
  console.log(`\n  Template staff rarity: ${templateStaff.rarity} (drop was upgraded to 'legendary' without corrupting the template)`);

  // ── Summary ───────────────────────────────────────────────────────────────────

  printSection('Summary');
  console.log(`  - ${goblinPack.length} goblins spawned from 1 archetype`);
  console.log(`  - 1 boss spawned with ${bossInstance.abilities.length} abilities`);
  console.log('  - Each instance is fully independent of its archetype');
  console.log('  - Mutations to instances never corrupt the registry');
}

main();
