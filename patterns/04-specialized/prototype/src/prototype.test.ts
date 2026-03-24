import { describe, it, expect, beforeEach } from 'vitest';
import {
  Enemy,
  Item,
  EnemyRegistry,
  ItemRegistry,
  cloneDeep,
  shallowClone,
  createRegistry,
  type Cloneable,
  type Ability,
  type ItemEffect,
  type Rarity,
} from './prototype.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeGoblin(): Enemy {
  return new Enemy({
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
}

function makeDragon(): Enemy {
  return new Enemy({
    name: 'Elder Dragon',
    health: 5000,
    maxHealth: 5000,
    level: 50,
    position: { x: 0, y: 0, z: 0 },
    abilities: [
      { name: 'Fireball', cooldownMs: 3000, damage: 250, manaCost: 50 },
    ],
    equipment: {
      weapon: 'Dragon Claws',
      armor: 'Dragon Scales',
      bonusStats: { strength: 100 },
    },
    isBoss: true,
  });
}

function makePotion(): Item {
  return new Item({
    name: 'Health Potion',
    rarity: 'common',
    stats: { healAmount: 50 },
    effects: [{ type: 'heal', stat: 'health', magnitude: 50, durationMs: 0 }],
    stackable: true,
    quantity: 1,
  });
}

// ─── Test 1: Deep Clone Correctness ───────────────────────────────────────────

describe('Prototype: deep clone correctness — clone is independent of the original', () => {
  it('cloned Enemy has same property values as original', () => {
    const original = makeGoblin();
    const clone = original.clone();

    expect(clone.name).toBe(original.name);
    expect(clone.health).toBe(original.health);
    expect(clone.maxHealth).toBe(original.maxHealth);
    expect(clone.level).toBe(original.level);
    expect(clone.isBoss).toBe(original.isBoss);
    expect(clone.abilities).toEqual(original.abilities);
    expect(clone.equipment).toEqual(original.equipment);
    expect(clone.position).toEqual(original.position);
  });

  it('mutating clone abilities array does NOT affect original prototype', () => {
    const original = makeGoblin();
    const originalAbilityCount = original.abilities.length;
    const clone = original.clone();

    clone.learnAbility({ name: 'Poison Blade', cooldownMs: 12000, damage: 20, manaCost: 10 });

    expect(clone.abilities.length).toBe(originalAbilityCount + 1);
    expect(original.abilities.length).toBe(originalAbilityCount); // unchanged
  });

  it('mutating clone equipment bonusStats does NOT affect original', () => {
    const original = makeGoblin();
    const clone = original.clone();

    clone.equipment.bonusStats['poisonDamage'] = 8;

    expect(clone.equipment.bonusStats['poisonDamage']).toBe(8);
    expect(original.equipment.bonusStats['poisonDamage']).toBeUndefined(); // unchanged
  });

  it('modifying clone position does NOT affect original position', () => {
    const original = makeGoblin();
    const clone = original.clone();

    clone.spawnAt(99, 99, 99);

    expect(clone.position).toEqual({ x: 99, y: 99, z: 99 });
    expect(original.position).toEqual({ x: 0, y: 0, z: 0 }); // unchanged
  });

  it('cloned Enemy ability objects are independent — mutating one clone does not affect another', () => {
    const archetype = makeGoblin();
    const clone1 = archetype.clone();
    const clone2 = archetype.clone();

    clone1.abilities[0].damage = 999;

    expect(clone2.abilities[0].damage).toBe(12); // unaffected
    expect(archetype.abilities[0].damage).toBe(12); // unaffected
  });

  it('cloned Item effects[] are independent of original', () => {
    const original = makePotion();
    const clone = original.clone();

    clone.effects[0].magnitude = 999;
    clone.effects.push({ type: 'buff', stat: 'strength', magnitude: 10, durationMs: 1000 });

    expect(original.effects[0].magnitude).toBe(50); // unchanged
    expect(original.effects.length).toBe(1); // unchanged
  });

  it('cloned Item stats{} are independent of original', () => {
    const original = makePotion();
    const clone = original.clone();

    clone.stats['healAmount'] = 0;

    expect(original.stats['healAmount']).toBe(50); // unchanged
  });
});

// ─── Test 2: PrototypeRegistry ─────────────────────────────────────────────────

describe('Prototype: EnemyRegistry — archetype store and defensive cloning', () => {
  let registry: EnemyRegistry;

  beforeEach(() => {
    registry = new EnemyRegistry();
    registry.register('goblin', makeGoblin());
    registry.register('dragon', makeDragon());
  });

  it('spawn() returns a new Enemy with same base values as the archetype', () => {
    const goblin = registry.spawn('goblin');
    expect(goblin.name).toBe('Goblin Scout');
    expect(goblin.health).toBe(80);
    expect(goblin.level).toBe(3);
    expect(goblin.abilities.length).toBe(2);
  });

  it('spawn() returns a different object reference on each call', () => {
    const g1 = registry.spawn('goblin');
    const g2 = registry.spawn('goblin');
    expect(g1).not.toBe(g2);
  });

  it('mutating one spawned instance does not affect the next spawn', () => {
    const g1 = registry.spawn('goblin');
    g1.takeDamage(50);
    g1.learnAbility({ name: 'Corrupted Strike', cooldownMs: 2000, damage: 30, manaCost: 5 });

    const g2 = registry.spawn('goblin');
    expect(g2.health).toBe(80); // full health from archetype
    expect(g2.abilities.length).toBe(2); // original ability count
  });

  it('registering an enemy stores a defensive clone — mutating original does not affect archetype', () => {
    const original = makeGoblin();
    registry.register('mutating-goblin', original);

    // Mutate original after registration
    original.health = 1;
    original.abilities.push({ name: 'Post-Register Ability', cooldownMs: 0, damage: 0, manaCost: 0 });

    const spawned = registry.spawn('mutating-goblin');
    expect(spawned.health).toBe(80); // archetype was a clone of original at registration time
    expect(spawned.abilities.length).toBe(2); // not affected by post-registration mutation
  });

  it('spawn() throws for unknown archetype name', () => {
    expect(() => registry.spawn('unknown-monster')).toThrow('EnemyRegistry: no archetype registered for "unknown-monster"');
  });

  it('listArchetypes() returns all registered names', () => {
    const names = registry.listArchetypes();
    expect(names).toContain('goblin');
    expect(names).toContain('dragon');
    expect(names.length).toBe(2);
  });

  it('has() correctly reports registered and unregistered names', () => {
    expect(registry.has('goblin')).toBe(true);
    expect(registry.has('troll')).toBe(false);
  });

  it('spawned dragon has isBoss=true and correct boss stats', () => {
    const dragon = registry.spawn('dragon');
    expect(dragon.isBoss).toBe(true);
    expect(dragon.health).toBe(5000);
    expect(dragon.level).toBe(50);
  });
});

// ─── Test 3: Functional Variant — cloneDeep, shallowClone, createRegistry ─────

describe('Prototype: functional variant — cloneDeep and createRegistry', () => {
  it('cloneDeep produces a structurally equal but reference-independent copy', () => {
    const original = { a: 1, nested: { b: [1, 2, 3] } };
    const clone = cloneDeep(original);

    expect(clone).toEqual(original);
    expect(clone).not.toBe(original);
    expect(clone.nested).not.toBe(original.nested);
    expect(clone.nested.b).not.toBe(original.nested.b);
  });

  it('mutating cloneDeep result does not affect the original', () => {
    const original = { name: 'Fireblast', elements: ['fire', 'arcane'] };
    const clone = cloneDeep(original);

    clone.elements.push('lightning');
    clone.name = 'Modified';

    expect(original.elements.length).toBe(2);
    expect(original.name).toBe('Fireblast');
  });

  it('shallowClone shares nested arrays — demonstrates the problem it does NOT solve', () => {
    const original = makeGoblin();
    const shallow = shallowClone(original);

    // Shallow copy: abilities array is shared between original and shallow
    shallow.abilities.push({ name: 'Shallow-only', cooldownMs: 0, damage: 0, manaCost: 0 });

    // This demonstrates the hazard — both see the mutation
    expect(original.abilities.length).toBe(shallow.abilities.length);
  });

  it('createRegistry stores and returns deep-cloned prototypes', () => {
    interface SpellData {
      name: string;
      elements: string[];
      power: number;
    }

    const registry = createRegistry<SpellData>();
    registry.register('fireball', { name: 'Fireball', elements: ['fire'], power: 50 });

    const s1 = registry.spawn('fireball');
    s1.elements.push('arcane');
    s1.power = 999;

    const s2 = registry.spawn('fireball');
    expect(s2.elements).toEqual(['fire']); // unaffected
    expect(s2.power).toBe(50); // unaffected
  });

  it('createRegistry.spawn throws for unregistered keys', () => {
    const registry = createRegistry<{ x: number }>();
    expect(() => registry.spawn('missing')).toThrow('Registry: "missing" not found');
  });

  it('createRegistry.list() returns all registered names', () => {
    const registry = createRegistry<{ v: number }>();
    registry.register('alpha', { v: 1 });
    registry.register('beta', { v: 2 });

    expect(registry.list()).toContain('alpha');
    expect(registry.list()).toContain('beta');
    expect(registry.list().length).toBe(2);
  });

  it('Enemy satisfies the Cloneable<Enemy> interface', () => {
    const enemy: Cloneable<Enemy> = makeGoblin();
    const clone = enemy.clone();
    expect(clone).toBeInstanceOf(Enemy);
    expect(clone.name).toBe('Goblin Scout');
  });
});
