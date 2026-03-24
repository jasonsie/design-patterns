# Prototype

## Design Scenario (設計情境)

> **EN**: Your game engine needs to spawn hundreds of enemies per level. Each enemy archetype (Goblin, Dragon, Skeleton) is configured once with complex nested state: abilities[], equipment{bonusStats{}}, animations, AI parameters. Re-running all that initialization for every spawn is slow. How do you create new instances cheaply while guaranteeing each instance is fully independent of the archetype?
> **中文**: 你的遊戲引擎需要在每個關卡生成數百個敵人。每種敵人原型（哥布林、龍、骷髏）都有複雜的嵌套狀態：技能[]、裝備{bonusStats{}}、動畫、AI參數，只需設定一次。為每次生成重新執行所有初始化太慢了。如何低成本創建新實例，同時保證每個實例與原型完全獨立？

---

## [R] Requirements Exploration

### Core Problem

A game engine's dungeon room might spawn 50 goblins at once. If spawning a goblin means reconstructing it from scratch — loading the model, running the AI setup, applying ability configurations — that initialization runs 50 times in a frame, causing a stutter. Yet every goblin starts with identical stats: the same health, the same abilities, the same equipment. The only difference is spawn position and the mutations that happen during gameplay.

The deeper problem appears when you try to share data to avoid the cost. A naive approach — keeping one goblin object and reassigning its position — means all 50 "goblins" are the same object. Damage dealt to one affects all. The alternative naive approach — a shallow copy (`Object.assign`) — shares the nested arrays: pushing a new ability onto one goblin corrupts the archetype's ability list, causing every future spawn to carry that mutation.

The Prototype pattern solves this by making the object itself responsible for producing correct deep copies via `clone()`. The archetype "knows" its own structure, so it knows which nested objects need new allocations versus which primitives can be copied directly.

### When to Use This Pattern
- Creating new instances is more expensive than copying an existing one (complex initialization, deep configuration)
- You need many instances that start with the same configuration but evolve independently
- The exact class of the object to create is determined at runtime (registry-based spawning)
- You want to avoid a complex class hierarchy of factories for each combination of settings
- Objects have deeply nested mutable state that naive copying would corrupt

### When NOT to Use It
- Objects are simple and cheap to construct — the cloning overhead isn't justified
- Objects hold non-cloneable resources (open file handles, database connections, live streams)
- You need true immutable value objects — if objects can't be mutated after creation, cloning and sharing are equivalent; use `structuredClone` or spread directly at the call site
- Circular references in the object graph complicate `clone()` implementation (though `structuredClone` handles this)

---

## [A] Architecture

### Classification
- **Category**: Creational
- **Scope**: Object
- **Core principle**: Delegate object creation to the prototype itself — `clone()` is a factory method on the object that knows how to copy itself correctly

### Structure

```
┌─────────────────────────────────────┐
│           EnemyRegistry             │
│─────────────────────────────────────│
│ - archetypes: Map<string, Enemy>    │
│─────────────────────────────────────│
│ + register(name, enemy: Enemy)      │
│ + spawn(name): Enemy                │
└────────────────┬────────────────────┘
                 │ stores and clones
                 ▼
    ┌────────────────────────┐
    │   <<interface>>        │
    │   Cloneable<T>         │
    │────────────────────────│
    │ + clone(): T           │
    └────────────┬───────────┘
                 △ implements
       ┌─────────┴──────────┐
       │                    │
       ▼                    ▼
    Enemy               Item
 (ConcretePrototype) (ConcretePrototype)
 - name: string       - name: string
 - health: number     - rarity: Rarity
 - abilities: []      - stats: {}
 - equipment: {}      - effects: []
 + clone(): Enemy     + clone(): Item
```

### Participants
| Role | Description |
|------|-------------|
| `Cloneable<T>` | Prototype interface — declares `clone(): T`. Every cloneable object satisfies this contract. |
| `Enemy` | ConcretePrototype — implements `clone()` with a full deep copy of `abilities[]`, `equipment.bonusStats{}`, and `position{}`. |
| `Item` | ConcretePrototype — implements `clone()` with a full deep copy of `effects[]` and `stats{}`. |
| `EnemyRegistry` | PrototypeRegistry — named store of archetypes; `spawn(name)` returns a deep clone. Stores defensive clones on `register()`. |
| `ItemRegistry` | PrototypeRegistry for items — same pattern as EnemyRegistry. |

### Collaborations

1. During level design: the game designer calls `registry.register('goblin', configuredGoblin)`. The registry stores a defensive clone.
2. At runtime (level load): the dungeon generator calls `registry.spawn('goblin')` for each spawn point.
3. The registry retrieves the stored archetype and calls `archetype.clone()`.
4. `clone()` allocates a new `Enemy`, copying all primitive fields and deep-copying all nested objects.
5. The caller receives a fully independent instance, positions it at the spawn point, and adds it to the scene.
6. Damage, ability mutations, and equipment changes on the instance never affect the archetype.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The Prototype interface — the single method contract
interface Cloneable<T> {
  clone(): T;
}

// ConcretePrototype with deep nested state
class Enemy implements Cloneable<Enemy> {
  name: string;
  health: number;
  abilities: Ability[];        // array — must be deep-cloned
  equipment: Equipment;        // object with nested bonusStats{} — must be deep-cloned
  position: Position;          // struct — copy by value

  clone(): Enemy {
    return new Enemy({
      name: this.name,         // primitive — safe to copy directly
      health: this.health,     // primitive — safe to copy directly
      abilities: this.abilities.map(a => ({ ...a })),  // spread each Ability struct
      equipment: {
        weapon: this.equipment.weapon,   // primitive
        bonusStats: { ...this.equipment.bonusStats },  // spread the nested map
      },
      position: { ...this.position },   // spread the position struct
    });
  }
}

// PrototypeRegistry
class EnemyRegistry {
  private archetypes: Map<string, Enemy>;
  register(name: string, enemy: Enemy): void; // stores enemy.clone()
  spawn(name: string): Enemy;                 // returns archetype.clone()
}
```

### Type Relationships

- `Cloneable<T>` is the **protocol** — concrete types implement it to declare they can be cloned
- `Enemy` and `Item` are **ConcretePrototypes** — they own the cloning logic for their own structure
- `EnemyRegistry` is the **PrototypeRegistry** — it stores templates and produces clones on demand
- `Ability`, `Equipment`, `ItemEffect` are **value structs** — cloned by spreading (`{ ...obj }`)

---

## [I] Interface Definition

### Public API

```typescript
// 1. Define an archetype (expensive — done once, during level setup)
const goblin = new Enemy({
  name: 'Goblin Scout',
  health: 80,
  abilities: [
    { name: 'Stab', cooldownMs: 1000, damage: 12, manaCost: 0 },
  ],
  equipment: { weapon: 'Rusty Dagger', armor: 'Leather Scraps', bonusStats: { agility: 5 } },
  position: { x: 0, y: 0, z: 0 },
  level: 3,
});

// 2. Register in the registry (stores a defensive clone)
const registry = new EnemyRegistry();
registry.register('goblin', goblin);

// 3. Spawn instances — fast, no re-initialization
const spawn1 = registry.spawn('goblin').spawnAt(10, 0, 15);
const spawn2 = registry.spawn('goblin').spawnAt(12, 0, 15);

// 4. Mutate instances freely — archetype is unaffected
spawn1.takeDamage(30);
spawn1.learnAbility({ name: 'Enrage', cooldownMs: 0, damage: 25, manaCost: 0 });
// spawn2 and future spawns are still at full health with 1 ability

// 5. Functional variant — structuredClone for plain data objects
const cloneDeep = <T>(obj: T): T => structuredClone(obj);
const spellCopy = cloneDeep(spellData);
```

### Extension Points

To add a new enemy type:

```typescript
class BossEnemy extends Enemy {
  // Additional boss-specific fields
  phaseCount: number;
  enrageThresholdPct: number;

  clone(): BossEnemy {
    return new BossEnemy({
      ...this.baseParams(),    // delegate to parent's field extraction
      phaseCount: this.phaseCount,
      enrageThresholdPct: this.enrageThresholdPct,
    });
  }
}

// Register and use identically
registry.register('lich-king', new BossEnemy({ phaseCount: 3, ... }));
const lich = registry.spawn('lich-king') as BossEnemy;
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Prototype, pp. 117–126):

1. **Hides concrete product classes from the client.** The client interacts only with `registry.spawn('goblin')`. It never imports the `GoblinEnemy` class or calls `new GoblinEnemy(...)`. This decouples the spawner from the concrete type.
2. **Adding and removing products at runtime.** You can register new archetypes at runtime (from a config file, from an expansion pack DLL) without recompiling. The registry is an open registry, not a closed enum.
3. **Specifying new objects by varying values.** Instead of a class hierarchy of `GoblinScout`, `GoblinWarrior`, `GoblinShaman`, you configure variants by setting values on a single `Enemy` class. Prototypes reduce the need for subclassing.
4. **Specifying new objects by varying structure.** Complex compositions — an enemy that is built from sub-components (AI module, animation rig, loot table) — can be cloned as a whole without knowing the internal structure.
5. **Reduced subclassing.** Factory Method often produces a parallel hierarchy of creators for each product. Prototype doesn't — the product clones itself.
6. **Configuring an application dynamically.** The game level file specifies archetype names and their configurations. The registry loads them at startup. Prototypes enable data-driven object creation.

### TypeScript-Specific Considerations

- **`structuredClone()` vs manual `clone()`**: For plain data objects (no methods), `structuredClone()` (Node 17+, all modern browsers) is the platform-native solution — it handles cyclic references, Maps, Sets, and Dates correctly. For class instances with methods, manual `clone()` is required because `structuredClone` strips the prototype chain.
- **`Object.assign` is a shallow clone**: `Object.assign({}, obj)` only copies top-level own properties. Nested objects are shared by reference. Always use `{ ...obj }` or `structuredClone` or explicit manual copying for nested structures.
- **Generics on the Cloneable interface**: `Cloneable<T>` ensures `clone()` returns the concrete type (`Enemy`, not `Cloneable<Enemy>`), so callers don't need to downcast. This is particularly useful when the registry is generic: `createRegistry<T>()`.
- **Defensive registration**: Storing `enemy.clone()` on `register()` (not the raw reference) prevents a subtle bug where the caller passes in their archetype object and later mutates it — the registry's stored template would be corrupted.

### Real-World Usage in the Wild

- **Java's `Object.clone()` and `Cloneable` marker interface**: Java provides `protected Object clone()` in `Object`. Classes implement `Cloneable` to opt in. The pattern is native to Java's standard library — `ArrayList`, `HashMap` use it. The GoF book used Java extensively for this pattern.
- **JavaScript `structuredClone()`**: The Web Platform added `structuredClone()` in 2022 (Node 17, all modern browsers), directly implementing the Prototype pattern for serializable data. Previously developers used `JSON.parse(JSON.stringify(obj))` as an imperfect workaround.
- **Redux state management**: Redux requires reducers to return new state objects (deep clone semantics). Libraries like `immer` use a proxy-based approach to produce deep clones efficiently, implementing the same "copy on write" principle as Prototype.
- **React component state**: `useState` and immutable updates (`{ ...prev, field: newValue }`) are shallow Prototype cloning at the component level. Deep nested state requires `structuredClone` or Immer.
- **Unreal Engine's Blueprint system**: Unreal's `UObject::CreateDefaultSubobject` and Blueprint subclassing use Prototype semantics — a Blueprint (archetype) is stamped out as instances in the world, with the instance data stored as an override delta on top of the archetype.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Abstract Factory | Alternative | Abstract Factory creates objects from scratch via a factory hierarchy. Prototype creates objects by cloning an existing instance. Prototype is simpler when the archetype is known at runtime; Abstract Factory is better when creation parameters vary structurally. |
| Factory Method | Complement | Factory Method decides *which* class to instantiate. Prototype eliminates the need to know the class at all — you clone whatever the registry holds. |
| Composite | Often combined | Composite structures (trees of components) are prime candidates for Prototype — cloning a composite subtree is cleaner than rebuilding it from factories. |
| Memento | Related | Memento captures and restores object state. Prototype captures state by cloning (a "snapshot" is a clone). The intent differs: Memento is for undo/redo; Prototype is for instance creation. |
| Flyweight | Contrast | Flyweight shares state between objects to reduce memory. Prototype duplicates state to produce independent objects. They solve opposite problems: sharing vs. isolation. |

### Key Design Insights

1. **`clone()` is a factory method on the product.** Unlike Factory Method (factory creates product) or Abstract Factory (factory family creates product families), Prototype has the product create itself. This shifts the creation responsibility to where the structural knowledge lives.
2. **Deep clone is the contract; the mechanism is an implementation detail.** Whether you use `structuredClone`, manual field copying, or JSON round-trip doesn't matter to callers. What matters is the guarantee: mutating the clone never affects the original.
3. **The registry pattern decouples name from type.** `registry.spawn('goblin')` doesn't import `GoblinEnemy`. This enables plugin systems, config-driven level design, and runtime-loaded expansion content.
4. **Common mistake — shallow clone assumed to be deep.** `const copy = { ...enemy }` copies `name` (string, immutable), `health` (number, immutable), but `abilities` is still the same array reference. Push to `copy.abilities` and the original is corrupted. Always test cloning with nested mutation assertions.
