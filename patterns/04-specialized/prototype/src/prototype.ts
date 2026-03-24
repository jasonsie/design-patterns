/**
 * Prototype Pattern — Game Engine Prefab System
 *
 * Intent (GoF): Specify the kinds of objects to create using a prototypical
 * instance, and create new objects by copying this prototype.
 *
 * Participants:
 *   - Cloneable<T>      : the Prototype interface (clone(): T)
 *   - Enemy             : ConcretePrototype — has nested abilities[], equipment{}
 *   - Item              : ConcretePrototype — has nested effects[], stats{}
 *   - EnemyRegistry     : PrototypeRegistry — named store of Enemy archetypes
 *   - ItemRegistry      : PrototypeRegistry — named store of Item templates
 */

// ─── Domain value objects ──────────────────────────────────────────────────────

export interface Position {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Equipment {
  weapon: string;
  armor: string;
  /** Bonus stats granted by the equipment set */
  bonusStats: Record<string, number>;
}

export interface Ability {
  name: string;
  cooldownMs: number;
  damage: number;
  manaCost: number;
}

export interface ItemEffect {
  type: 'buff' | 'debuff' | 'heal';
  stat: string;
  magnitude: number;
  durationMs: number;
}

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

// ─── Prototype interface ───────────────────────────────────────────────────────

/**
 * Cloneable<T> — the Prototype interface.
 *
 * Every prototype must implement `clone()`, which returns a fully independent
 * copy of the object. The returned type is the same as the concrete class so
 * callers don't need to downcast.
 */
export interface Cloneable<T> {
  /** Return a deep copy of this object. Mutating the copy must NOT affect the original. */
  clone(): T;
}

// ─── ConcretePrototype 1: Enemy ───────────────────────────────────────────────

/**
 * Enemy — ConcretePrototype.
 *
 * Represents an enemy archetype in the game engine. Enemies have deeply nested
 * mutable state: abilities[], equipment{bonusStats{}}, position{}.
 *
 * A naive shallow copy (Object.assign / spread) would share the nested arrays
 * and objects between the prototype and the clone — mutating the clone's
 * abilities would corrupt the archetype. `clone()` performs a deep copy.
 */
export class Enemy implements Cloneable<Enemy> {
  public name: string;
  public health: number;
  public maxHealth: number;
  public level: number;
  public position: Position;
  /** Array of abilities — must be deep-cloned to avoid sharing with prototype */
  public abilities: Ability[];
  /** Equipment with nested bonusStats — must be deep-cloned */
  public equipment: Equipment;
  public isBoss: boolean;

  constructor(params: {
    name: string;
    health: number;
    maxHealth: number;
    level: number;
    position: Position;
    abilities: Ability[];
    equipment: Equipment;
    isBoss?: boolean;
  }) {
    this.name = params.name;
    this.health = params.health;
    this.maxHealth = params.maxHealth;
    this.level = params.level;
    this.position = { ...params.position };
    this.abilities = params.abilities.map((a) => ({ ...a }));
    this.equipment = {
      weapon: params.equipment.weapon,
      armor: params.equipment.armor,
      bonusStats: { ...params.equipment.bonusStats },
    };
    this.isBoss = params.isBoss ?? false;
  }

  /**
   * Deep-clone this enemy.
   *
   * Returns a new Enemy whose nested arrays and objects are independent of this
   * instance. This is the core of the Prototype pattern: rather than calling
   * `new Enemy(expensiveInitParams)` every time, the game engine calls
   * `archetype.clone()` which is faster and preserves configured state.
   */
  clone(): Enemy {
    return new Enemy({
      name: this.name,
      health: this.health,
      maxHealth: this.maxHealth,
      level: this.level,
      position: { ...this.position },
      abilities: this.abilities.map((a) => ({ ...a })),
      equipment: {
        weapon: this.equipment.weapon,
        armor: this.equipment.armor,
        bonusStats: { ...this.equipment.bonusStats },
      },
      isBoss: this.isBoss,
    });
  }

  /** Spawn at a specific world position — mutates only this instance */
  spawnAt(x: number, y: number, z: number): this {
    this.position = { x, y, z };
    return this;
  }

  /** Deal damage to this enemy instance */
  takeDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
  }

  /** Add an ability to this instance's ability list */
  learnAbility(ability: Ability): void {
    this.abilities.push({ ...ability });
  }

  get isAlive(): boolean {
    return this.health > 0;
  }

  toString(): string {
    return `Enemy(${this.name} lv${this.level} hp=${this.health}/${this.maxHealth} pos=(${this.position.x},${this.position.y},${this.position.z}))`;
  }
}

// ─── ConcretePrototype 2: Item ────────────────────────────────────────────────

/**
 * Item — ConcretePrototype.
 *
 * Represents a loot item template. Items have nested effects[] and stats{}.
 * The registry stores a configured archetype; spawning an item clones it.
 */
export class Item implements Cloneable<Item> {
  public name: string;
  public rarity: Rarity;
  public stats: Record<string, number>;
  /** Array of status effects the item applies on use */
  public effects: ItemEffect[];
  public stackable: boolean;
  public quantity: number;

  constructor(params: {
    name: string;
    rarity: Rarity;
    stats: Record<string, number>;
    effects: ItemEffect[];
    stackable?: boolean;
    quantity?: number;
  }) {
    this.name = params.name;
    this.rarity = params.rarity;
    this.stats = { ...params.stats };
    this.effects = params.effects.map((e) => ({ ...e }));
    this.stackable = params.stackable ?? false;
    this.quantity = params.quantity ?? 1;
  }

  /**
   * Deep-clone this item template.
   * The spawned item's effects[] and stats{} are fully independent of the archetype.
   */
  clone(): Item {
    return new Item({
      name: this.name,
      rarity: this.rarity,
      stats: { ...this.stats },
      effects: this.effects.map((e) => ({ ...e })),
      stackable: this.stackable,
      quantity: this.quantity,
    });
  }

  /** Apply a rarity upgrade to this instance — does not affect the prototype */
  upgradeRarity(newRarity: Rarity): void {
    this.rarity = newRarity;
  }

  toString(): string {
    return `Item(${this.name} [${this.rarity}] qty=${this.quantity})`;
  }
}

// ─── PrototypeRegistry: EnemyRegistry ─────────────────────────────────────────

/**
 * EnemyRegistry — PrototypeRegistry.
 *
 * Maintains a named collection of Enemy archetypes.
 * `spawn(name)` clones the archetype and returns a fresh instance.
 * This avoids reconstructing complex enemies from scratch every time.
 *
 * Design note: The registry stores the canonical templates. Callers always
 * receive clones — they can mutate them freely without corrupting the archetypes.
 */
export class EnemyRegistry {
  private readonly archetypes = new Map<string, Enemy>();

  /**
   * Register an enemy archetype under the given key.
   * A defensive clone is stored so the original passed in is not retained by reference.
   */
  register(name: string, enemy: Enemy): void {
    this.archetypes.set(name, enemy.clone());
  }

  /**
   * Spawn a new enemy instance from the named archetype.
   * Returns a deep clone — mutating the result never affects the archetype.
   * @throws if the archetype name is not registered
   */
  spawn(name: string): Enemy {
    const archetype = this.archetypes.get(name);
    if (!archetype) {
      throw new Error(`EnemyRegistry: no archetype registered for "${name}"`);
    }
    return archetype.clone();
  }

  /** List all registered archetype names */
  listArchetypes(): string[] {
    return [...this.archetypes.keys()];
  }

  /** Check if a name is registered */
  has(name: string): boolean {
    return this.archetypes.has(name);
  }
}

// ─── PrototypeRegistry: ItemRegistry ──────────────────────────────────────────

/**
 * ItemRegistry — PrototypeRegistry for items.
 */
export class ItemRegistry {
  private readonly templates = new Map<string, Item>();

  /** Register an item template. Stores a defensive clone. */
  register(name: string, item: Item): void {
    this.templates.set(name, item.clone());
  }

  /**
   * Spawn a fresh item instance from the named template.
   * @throws if the template name is not registered
   */
  spawn(name: string): Item {
    const template = this.templates.get(name);
    if (!template) {
      throw new Error(`ItemRegistry: no template registered for "${name}"`);
    }
    return template.clone();
  }

  listTemplates(): string[] {
    return [...this.templates.keys()];
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Prototype — the modern JavaScript approach.
 *
 * `structuredClone()` (available since Node 17 / V8 98) performs a deep clone
 * of any serializable object graph. It handles nested objects, arrays, Maps,
 * Sets, and dates correctly. For plain data objects (no methods) this is the
 * idiomatic and fastest approach.
 *
 * `shallowClone` demonstrates why shallow copying is dangerous for nested data.
 */

/** Deep-clone any serializable value — the modern platform API for cloning */
export const cloneDeep = <T>(obj: T): T => structuredClone(obj);

/**
 * Shallow clone using Object.assign.
 * Top-level properties are copied, but nested objects are shared.
 * Modifying the clone's nested arrays WILL affect the original.
 */
export const shallowClone = <T extends object>(obj: T): T =>
  Object.assign(Object.create(Object.getPrototypeOf(obj)) as T, obj);

/**
 * Functional registry — a factory function that returns a prototype registry
 * for plain data objects (no class methods required).
 */
export function createRegistry<T extends object>(): {
  register: (name: string, prototype: T) => void;
  spawn: (name: string) => T;
  list: () => string[];
} {
  const store = new Map<string, T>();

  return {
    register(name: string, prototype: T): void {
      store.set(name, cloneDeep(prototype));
    },
    spawn(name: string): T {
      const proto = store.get(name);
      if (!proto) throw new Error(`Registry: "${name}" not found`);
      return cloneDeep(proto);
    },
    list(): string[] {
      return [...store.keys()];
    },
  };
}

// ─── Demo ──────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Prototype Pattern Demo — Game Engine Prefab System');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant ────────────────────────────────────────────────────────────

  const registry = new EnemyRegistry();

  // Define enemy archetypes once
  const goblinArchetype = new Enemy({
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

  const dragonArchetype = new Enemy({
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

  registry.register('goblin', goblinArchetype);
  registry.register('dragon', dragonArchetype);

  console.log('\nArchetypes registered:', registry.listArchetypes());

  // Spawn multiple goblins — each is an independent deep clone
  const goblin1 = registry.spawn('goblin').spawnAt(10, 0, 15);
  const goblin2 = registry.spawn('goblin').spawnAt(12, 0, 15);
  const goblin3 = registry.spawn('goblin').spawnAt(14, 0, 15);

  console.log('\n── Spawned goblins ──────────────────────────────────');
  console.log(goblin1.toString());
  console.log(goblin2.toString());
  console.log(goblin3.toString());

  // ── Key Demo: Deep Clone Independence ─────────────────────────────────────

  console.log('\n── Deep clone independence ──────────────────────────');

  // Mutate goblin1 — add an ability and deal damage
  goblin1.learnAbility({ name: 'Poison Blade', cooldownMs: 12000, damage: 20, manaCost: 10 });
  goblin1.takeDamage(30);
  goblin1.equipment.bonusStats['poisonDamage'] = 8;

  console.log(`goblin1 after mutation: hp=${goblin1.health}, abilities=${goblin1.abilities.length}, bonusPoisonDmg=${goblin1.equipment.bonusStats['poisonDamage']}`);
  console.log(`goblin2 (unaffected):   hp=${goblin2.health}, abilities=${goblin2.abilities.length}, bonusPoisonDmg=${goblin2.equipment.bonusStats['poisonDamage'] ?? 'undefined'}`);

  // Verify archetype is also unaffected (registry stored a defensive clone)
  const freshGoblin = registry.spawn('goblin');
  console.log(`fresh spawn from archetype: hp=${freshGoblin.health}, abilities=${freshGoblin.abilities.length}`);

  // ── Item Registry ──────────────────────────────────────────────────────────

  const itemRegistry = new ItemRegistry();

  itemRegistry.register('health-potion', new Item({
    name: 'Health Potion',
    rarity: 'common',
    stats: { healAmount: 50 },
    effects: [{ type: 'heal', stat: 'health', magnitude: 50, durationMs: 0 }],
    stackable: true,
    quantity: 1,
  }));

  itemRegistry.register('fire-staff', new Item({
    name: 'Staff of Flames',
    rarity: 'rare',
    stats: { spellPower: 45, fireDamage: 30, mana: 20 },
    effects: [
      { type: 'buff', stat: 'fireDamage', magnitude: 15, durationMs: 5000 },
    ],
    stackable: false,
    quantity: 1,
  }));

  const loot1 = itemRegistry.spawn('health-potion');
  const loot2 = itemRegistry.spawn('fire-staff');
  loot2.upgradeRarity('epic'); // mutate clone only

  console.log('\n── Item loot drops ───────────────────────────────────');
  console.log(loot1.toString());
  console.log(loot2.toString());

  const freshStaff = itemRegistry.spawn('fire-staff');
  console.log(`archetype staff rarity: ${freshStaff.rarity} (unaffected by upgrade)`);

  // ── Functional Variant ────────────────────────────────────────────────────

  console.log('\n── Functional Variant (structuredClone) ─────────────');

  interface SpellData {
    name: string;
    elements: string[];
    metadata: { author: string; version: number };
  }

  const fireblastProto: SpellData = {
    name: 'Fireblast',
    elements: ['fire', 'arcane'],
    metadata: { author: 'Archmage Zircon', version: 1 },
  };

  const spellRegistry = createRegistry<SpellData>();
  spellRegistry.register('fireblast', fireblastProto);

  const spell1 = spellRegistry.spawn('fireblast');
  spell1.elements.push('lightning'); // mutate clone
  spell1.metadata.version = 2;

  const spell2 = spellRegistry.spawn('fireblast');
  console.log(`spell1 elements: [${spell1.elements.join(', ')}]`); // fire, arcane, lightning
  console.log(`spell2 elements: [${spell2.elements.join(', ')}]`); // fire, arcane (unaffected)
  console.log(`spell1 version: ${spell1.metadata.version}, spell2 version: ${spell2.metadata.version}`);

  // Shallow clone demonstration — shows why it is dangerous
  console.log('\n── Shallow clone vs deep clone ──────────────────────');
  const shallowCopy = shallowClone(goblinArchetype);
  shallowCopy.abilities.push({ name: 'SHALLOW ONLY', cooldownMs: 0, damage: 0, manaCost: 0 });
  console.log(`goblinArchetype abilities after shallow clone push: ${goblinArchetype.abilities.length} (the shallow clone's abilities array is SHARED)`);
  // Note: shallowClone shows the problem; Enemy.clone() solves it correctly

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: clone() returns independent instances.');
  console.log('  Mutating a spawn never corrupts the archetype.');
  console.log('  structuredClone() is the platform-native deep clone.');
  console.log('═══════════════════════════════════════════════════════');
}

demo().catch(console.error);
