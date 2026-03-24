# Flyweight

## Design Scenario (設計情境)

> **EN**: Your web-based map renderer needs to display a forest with 500,000 trees. Each tree has a species (oak, pine, birch), texture, and color — but also a unique x/y position and age. Creating 500,000 full objects crashes the browser tab. How do you design the object model so you can render all 500,000 trees without allocating 500,000 distinct heavy objects?
>
> **中文**: 你的網頁地圖渲染器需要顯示一片有 500,000 棵樹的森林。每棵樹有樹種（橡樹、松樹、樺樹）、紋理和顏色，但也有唯一的 x/y 座標和樹齡。建立 500,000 個完整物件會讓瀏覽器頁籤崩潰。你如何設計物件模型，讓 500,000 棵樹都能渲染，卻不分配 500,000 個笨重的獨立物件？

---

## [R] Requirements Exploration

### Core Problem

A map renderer needs to draw a forest of 500,000 trees. Each tree naturally wants to be an object. The naive approach allocates one object per tree and stores everything — species name, texture URL, trunk color, canopy color, average height, average radius — alongside the unique position (x, y) and age. With 500,000 objects each holding dozens of bytes of repeated data, memory usage balloons and browser tabs crash.

The insight is that there are only a handful of distinct *tree types* in the forest. An oak is an oak: its texture URL, trunk color, canopy color, and rendering properties are identical across every oak instance. The x/y position and age are what differ between individual trees. This split — shared species data vs. unique instance data — is the core of the Flyweight pattern.

Flyweight formalises it: the species data (intrinsic state) lives in a small set of shared, immutable `TreeType` objects. Each visible tree instance carries only its unique position and age (extrinsic state) plus a reference to one of the shared `TreeType` flyweights. 500,000 trees with 3 species requires exactly 3 `TreeType` objects, not 500,000.

### When to Use This Pattern

- You need a very large number of fine-grained objects (thousands to millions)
- Most object state is identical across many instances and can be shared (intrinsic)
- Only a small portion of state is truly unique per instance (extrinsic)
- Application correctness does not depend on object identity — two trees of the same species are interchangeable
- Memory profiling shows the object count is the bottleneck

### When NOT to Use It

- Object count is small — factory indirection and key generation are pure overhead below a few hundred objects
- All state is unique per object — nothing can be extracted as shared intrinsic state
- Flyweights would need to be mutable — shared mutable state causes aliasing bugs
- Readability matters more than memory optimization at your current scale

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Separate intrinsic (shared, immutable, stored in the flyweight) state from extrinsic (unique, contextual, passed by the client) state, and pool the intrinsic objects

### Structure

```
┌──────────────────────────────────────────────────┐
│              TreeTypeFactory                     │
│              (FlyweightFactory)                  │
│──────────────────────────────────────────────────│
│ - pool: Map<string, TreeType>                    │
│──────────────────────────────────────────────────│
│ + getTreeType(species, texture, ...): TreeType   │──creates/returns──►┐
│ + poolSize: number                               │                    │
└──────────────────────────────────────────────────┘                    │
                                                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                                TreeType                                      │
│                                (Flyweight)                                   │
│──────────────────────────────────────────────────────────────────────────────│
│ + species: string         ← intrinsic (shared, immutable)                   │
│ + textureUrl: string      ← intrinsic                                       │
│ + trunkColor: string      ← intrinsic                                       │
│ + canopyColor: string     ← intrinsic                                       │
│ + avgHeightM: number      ← intrinsic                                       │
│──────────────────────────────────────────────────────────────────────────────│
│ + draw(x, y, age): string    ← extrinsic state passed as parameters         │
└──────────────────────────────────────────────────────────────────────────────┘
                                     ▲ shared reference
                                     │
┌──────────────────────────────────────────────────┐
│                   Tree                           │
│                   (uses Flyweight)               │
│──────────────────────────────────────────────────│
│ + x: number         ← extrinsic (unique per tree)│
│ + y: number         ← extrinsic                  │
│ + age: number       ← extrinsic                  │
│ + treeType: TreeType  (reference to flyweight)   │
│──────────────────────────────────────────────────│
│ + draw(): string                                 │
└──────────────────────────────────────────────────┘
         many Trees                ▲
              │                    │
┌─────────────────────────────────────────────────┐
│                  Forest                         │
│                  (Client / Context)             │
│─────────────────────────────────────────────────│
│ - trees: Tree[]                                 │
│ - factory: TreeTypeFactory                      │
│─────────────────────────────────────────────────│
│ + plantTree(x, y, age, species, ...)            │
│ + draw(): string[]                              │
│ + treeCount: number                             │
│ + uniqueTreeTypeCount: number                   │
└─────────────────────────────────────────────────┘
```

### Participants

| Role | Class | Description |
|------|-------|-------------|
| Flyweight | `TreeType` | Shared, immutable intrinsic state: species, texture, colors, avg height. One instance per unique species configuration. |
| FlyweightFactory | `TreeTypeFactory` | Maintains `Map<string, TreeType>` pool. Returns existing or creates new on first request per key. |
| Context (uses Flyweight) | `Tree` | Holds extrinsic state: `x`, `y`, `age`. Holds a reference to a shared `TreeType`. |
| Client | `Forest` | Holds many `Tree` objects. Delegates style resolution to the factory. Never creates `TreeType` directly. |

### Collaborations

1. `Forest.plantTree()` asks `TreeTypeFactory.getTreeType()` for the appropriate flyweight.
2. The factory checks its pool. On a hit it returns the existing `TreeType`. On a miss it creates one, caches it, and returns it.
3. `Forest` creates a `Tree` with the (possibly shared) `TreeType` reference and the tree's unique `x`, `y`, `age`.
4. Many `Tree` instances end up pointing to the same `TreeType` object in memory — identical species share a single object.

---

## [D] Data Model

### Intrinsic vs Extrinsic State

```
        INTRINSIC STATE                          EXTRINSIC STATE
    (shared, immutable, in TreeType)         (unique per Tree, outside flyweight)
   ┌──────────────────────────────────┐      ┌────────────────────────┐
   │  species:     'Oak'              │      │  x:    12450           │
   │  textureUrl:  '/oak-bark.png'    │      │  y:    78320           │
   │  trunkColor:  '#8B4513'          │      │  age:  87              │
   │  canopyColor: '#228B22'          │      └────────────────────────┘
   │  avgHeightM:  20                 │
   └──────────────────────────────────┘
        ONE object in the pool               ONE Tree instance per planted tree
```

### Core Interfaces (TypeScript)

```typescript
// Flyweight — holds only shareable, immutable properties
interface ITreeType {
  readonly species: string;
  readonly textureUrl: string;
  readonly trunkColor: string;
  readonly canopyColor: string;
  readonly avgHeightM: number;
  draw(x: number, y: number, age: number): string;
}

// Context object — holds unique per-tree data + flyweight reference
interface ITree {
  readonly x: number;        // extrinsic
  readonly y: number;        // extrinsic
  readonly age: number;      // extrinsic
  readonly treeType: ITreeType; // reference to shared flyweight
  draw(): string;
}

// Factory — manages the pool
interface ITreeTypeFactory {
  getTreeType(
    species: string, textureUrl: string,
    trunkColor: string, canopyColor: string,
    avgHeightM: number
  ): ITreeType;
  readonly poolSize: number;
}
```

---

## [I] Interface Definition

### Public API

```typescript
// 1. Create the factory and forest
const factory = new TreeTypeFactory();
const forest  = new Forest(factory);

// 2. Plant trees — species data is resolved from the pool automatically
forest.plantTree(100, 200, 45, 'Oak',  '/oak.png',  '#8B4513', '#228B22', 20);
forest.plantTree(150, 250, 12, 'Oak',  '/oak.png',  '#8B4513', '#228B22', 20); // shares TreeType
forest.plantTree(300, 100, 60, 'Pine', '/pine.png', '#A0522D', '#2E8B57', 25);

// 3. Inspect efficiency
console.log(forest.treeCount);           // 3
console.log(forest.uniqueTreeTypeCount); // 2 (Oak + Pine)

// 4. Verify identity — same species → same object reference
const oak1 = factory.getTreeType('Oak', '/oak.png', '#8B4513', '#228B22', 20);
const oak2 = factory.getTreeType('Oak', '/oak.png', '#8B4513', '#228B22', 20);
console.log(oak1 === oak2); // true

// 5. Functional variant
const { getTreeType, poolSize } = createTreeTypePool();
const pine = getTreeType('Pine', '/pine.png', '#A0522D', '#2E8B57', 25);
console.log(poolSize()); // 1
```

### Extension Points

To add a new tree species, simply call `plantTree` with the new species data — the factory handles pooling automatically:

```typescript
// Adding 'Birch' creates exactly one new TreeType in the pool
forest.plantTree(500, 300, 8, 'Birch', '/birch.png', '#F5F5DC', '#90EE90', 15);
console.log(forest.uniqueTreeTypeCount); // 3 (Oak, Pine, Birch)
// The 'draw(x, y, age)' method on TreeType is called with extrinsic state at render time
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Flyweight, pp. 195–206):

1. **Space savings from sharing.** The savings depend on: (a) the reduction in the total number of instances due to sharing, (b) the amount of intrinsic state per object, and (c) whether extrinsic state is computed or stored. The greater the sharing, the greater the savings. Greatest savings occur when objects use substantial quantities of both intrinsic and extrinsic state and the extrinsic state can be computed rather than stored.
2. **Run-time cost for extrinsic state.** Flyweights may introduce run-time costs associated with transferring, finding, and/or computing extrinsic state, especially if it was formerly stored as intrinsic state. However, such costs are offset by space savings which increase as more flyweights are shared.
3. **Sharing affects object structure.** The Flyweight pattern is often combined with the Composite pattern to represent a hierarchical structure as a graph with shared leaf nodes. A consequence of sharing is that flyweight leaf nodes cannot store a pointer to their parent — the parent pointer must be passed as part of extrinsic state. This has a major impact on how the objects communicate.

### TypeScript-Specific Considerations

- **Key generation**: Use a canonical string derived from all intrinsic fields. Pipe-delimited (`'Oak|/oak.png|#8B4513|#228B22|20'`) is fast and readable. `JSON.stringify` is safe but slower for hot paths.
- **Readonly enforcement**: Mark all flyweight fields `readonly` and expose only the interface — callers cannot accidentally mutate shared state.
- **Functional variant**: `createTreeTypePool()` returns a closure-based factory, idiomatic for functional or module-scoped code where class instantiation is awkward.
- **WeakRef considerations**: For very long-lived processes with evolving pool contents, `WeakRef<TreeType>` in the pool allows GC of species no longer in the scene. Standard `Map` prevents collection of all pooled entries permanently.

### Real-World Usage in the Wild

- **Three.js `BufferGeometry` sharing**: In WebGL, geometry data (vertices, normals, UVs) is expensive. Three.js allows multiple `Mesh` objects to share a single `BufferGeometry`. The geometry is intrinsic (shared); each mesh's position/rotation/scale is extrinsic.
- **Game engines — tile maps**: In 2D tile-based games, a `Tile` stores the sprite and collision flags (intrinsic). Each map cell stores only its grid coordinate and a reference to the shared `Tile`. A 1000×1000 map with 200 tile types uses 200 objects, not 1,000,000.
- **Java's `String.intern()`**: The JVM maintains a string pool. Interned strings with the same value share one object. The string content is intrinsic; usage context is extrinsic.
- **Font glyph caches**: Every font renderer (HarfBuzz, CoreText, DirectWrite) maintains a glyph cache. Each distinct glyph shape is rasterized once and cached — the positions are extrinsic, passed per draw call.
- **React fiber reconciler**: React reuses fiber node objects across renders rather than creating new objects on every update. The component type (intrinsic) is shared; the props and state (extrinsic) change per render.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Often used with | Flyweight is often combined with Composite to implement a logically hierarchical structure as a directed-acyclic graph with shared leaf nodes. Leaf nodes (characters, tiles, glyphs) are flyweights; composite nodes (rows, paragraphs) are not shared. |
| State | Implements using | Stateless State objects are natural Flyweight candidates. A state object with no instance fields can be safely shared across all context objects in that state. |
| Strategy | Implements using | Stateless Strategy objects (e.g., sort comparators, formatters) are natural flyweights. A single instance can serve all client contexts simultaneously. |
| Factory Method | Creation complement | The FlyweightFactory uses a Factory Method (or pool lookup) to create new flyweights on cache miss. The factory is what makes sharing transparent to the client. |
| Singleton | Structural overlap | A Flyweight pool with a single entry is structurally a Singleton. Distinction: Singleton limits to one instance total; Flyweight limits to one instance *per unique intrinsic state*. |

### Key Design Insights

1. **The intrinsic/extrinsic split is the entire pattern.** Identifying what is intrinsic (can be shared) vs. extrinsic (must stay with the context) is the hardest design decision. Get it wrong and either sharing is impossible or the flyweight becomes unusable. When in doubt: if removing the field makes different conceptual instances identical, it is intrinsic.
2. **Immutability is non-negotiable.** A mutable flyweight is a latent aliasing bug. If one caller changes the shared `TreeType`, all 500,000 trees that reference it suddenly have a different species. Use `readonly` on every intrinsic field and enforce it at the interface level.
3. **The factory is what makes it transparent.** Clients should never `new` a flyweight directly — they ask the factory. This is the mechanism that guarantees sharing. Without the factory, different call sites create independent objects even with identical data.
4. **Don't apply prematurely.** Flyweight is an optimization pattern. Apply it when profiling confirms that object-count-driven memory pressure is a real problem — not as a preemptive architectural choice. The indirection and key-generation complexity are real costs.
