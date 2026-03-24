# Flyweight

## Design Scenario (設計情境)

> **EN**: Your text editor renders thousands of character objects per page. Each character stores its font, size, color, bold, and italic flags. With 100,000 characters on screen, memory usage is exploding. How do you render 100,000 characters without creating 100,000 full style objects?
>
> **中文**: 你的文字編輯器每頁需要渲染數千個字元物件。每個字元都儲存其字體、大小、顏色、粗體和斜體標誌。當螢幕上有 100,000 個字元時，記憶體用量爆炸性增長。你如何在不建立 100,000 個完整樣式物件的情況下渲染 100,000 個字元？

---

## [R] Requirements Exploration

### Core Problem

A text editor manages enormous numbers of character objects. A single page of prose might contain 3,000–5,000 characters; a long document could exceed 500,000. If every character stores a full copy of its rendering properties (font family, point size, color, bold, italic), the total memory for those properties alone can run to tens of megabytes — just for data that is largely identical across characters.

The insight is that most characters share their *visual style*. A paragraph of body text has thousands of characters all using "Arial 12pt #1a1a1a". Only a handful of distinct combinations appear in any given document. The position and actual character value (the *extrinsic* state) are unique per character, but the style (the *intrinsic* state) is repeated endlessly.

Flyweight solves this by separating intrinsic from extrinsic state and sharing the intrinsic part. A factory maintains a pool of style objects; every request for "Arial 12pt bold" returns the same object from the pool. 10,000 characters with 5 unique styles means 5 `CharacterStyle` objects — not 10,000.

### When to Use This Pattern

- You need a very large number of fine-grained objects (thousands to millions)
- Most object state can be made extrinsic (passed in, not stored)
- After extrinsic state is removed, many groups of objects can be replaced with a much smaller set of shared objects
- Application doesn't depend on object identity — two "identical" flyweights must be interchangeable

### When NOT to Use It

- Object count is small — the factory overhead and complexity don't pay off below a few thousand objects
- All state is truly unique per object — nothing can be made extrinsic and shared
- You need objects that are mutable after construction — flyweights must be immutable
- Code clarity matters more than memory optimization at your scale

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Share fine-grained objects — separate intrinsic (shared, immutable) state from extrinsic (unique, contextual) state, and pool the intrinsic objects

### Structure

```
┌──────────────────────────────────────────────┐
│              CharacterStyleFactory            │
│  (FlyweightFactory)                          │
│──────────────────────────────────────────────│
│ - pool: Map<StyleKey, CharacterStyle>        │
│──────────────────────────────────────────────│
│ + getStyle(font, size, color, bold, italic)  │──creates/returns──►┐
│ + poolSize: number                           │                    │
└──────────────────────────────────────────────┘                    │
                                                                    ▼
┌─────────────────────────────────┐       ┌──────────────────────────────────┐
│         TextDocument            │       │         CharacterStyle            │
│         (Context)               │       │         (Flyweight)               │
│─────────────────────────────────│       │──────────────────────────────────│
│ - characters: Character[]       │       │ + font: string    ← intrinsic    │
│ - factory: CharacterStyleFactory│       │ + sizePt: number  ← intrinsic    │
│─────────────────────────────────│       │ + color: string   ← intrinsic    │
│ + addCharacter(...)             │       │ + bold: boolean   ← intrinsic    │
│ + characterCount: number        │       │ + italic: boolean ← intrinsic    │
│ + uniqueStyleCount: number      │       │──────────────────────────────────│
└─────────────┬───────────────────┘       │ + toCssString(): string          │
              │ contains many             └──────────────────────────────────┘
              ▼                                        ▲ shared reference
┌─────────────────────────────────┐                   │
│           Character             │                   │
│  (uses Flyweight)               │                   │
│─────────────────────────────────│                   │
│ + char: string   ← extrinsic    │                   │
│ + x: number      ← extrinsic    │───────────────────┘
│ + y: number      ← extrinsic    │
│ + style: CharacterStyle (ref)   │
│─────────────────────────────────│
│ + render(): string              │
└─────────────────────────────────┘
```

### Participants

| Role | Class | Description |
|------|-------|-------------|
| Flyweight | `CharacterStyle` | Shared, immutable intrinsic state: font, size, color, bold, italic. One instance per unique style combination. |
| FlyweightFactory | `CharacterStyleFactory` | Maintains the pool (`Map<StyleKey, CharacterStyle>`). Returns existing or creates new. |
| Context (uses Flyweight) | `Character` | Holds extrinsic state: `char`, `x`, `y`. Holds a reference to a shared `CharacterStyle`. |
| Client / Context holder | `TextDocument` | Holds many `Character` objects. Uses the factory to resolve styles — never creates `CharacterStyle` directly. |

### Collaborations

1. `TextDocument.addCharacter()` asks the `CharacterStyleFactory.getStyle()` for the appropriate style.
2. The factory checks its pool. On a hit, it returns the existing `CharacterStyle`. On a miss, it creates one, caches it, and returns it.
3. `TextDocument` creates a `Character` with the (possibly shared) style reference and the character's unique position/value.
4. Many `Character` instances end up pointing to the same `CharacterStyle` object in memory.

---

## [D] Data Model

### Intrinsic vs Extrinsic State

```
              INTRINSIC STATE                        EXTRINSIC STATE
          (shared, immutable, in flyweight)       (unique, per-use, outside flyweight)
         ┌──────────────────────────────┐         ┌──────────────────────────────┐
         │  font:    'Arial'            │         │  char:  'H'                  │
         │  sizePt:  12                 │         │  x:     120                  │
         │  color:   '#1a1a1a'          │         │  y:     64                   │
         │  bold:    false              │         └──────────────────────────────┘
         │  italic:  false              │
         └──────────────────────────────┘
              ONE object in the pool           ONE Character instance per glyph
```

### Core Interfaces (TypeScript)

```typescript
// Flyweight — holds only shareable, immutable properties
class CharacterStyle {
  readonly font: string;
  readonly sizePt: number;
  readonly color: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly key: StyleKey; // canonical cache key

  toCssString(): string;
  static makeKey(...): StyleKey;
}

// Context object — holds unique per-character data + flyweight reference
class Character {
  readonly char: string;      // extrinsic
  readonly x: number;         // extrinsic
  readonly y: number;         // extrinsic
  readonly style: CharacterStyle; // reference to shared flyweight

  render(): string;
}

// Factory — manages the pool
class CharacterStyleFactory {
  getStyle(font, sizePt, color, bold?, italic?): CharacterStyle;
  get poolSize(): number;
}
```

---

## [I] Interface Definition

### Public API

```typescript
// 1. Create the factory (shared pool)
const factory = new CharacterStyleFactory();
const doc     = new TextDocument(factory);

// 2. Add characters — style is resolved from the pool automatically
doc.addCharacter('H', 0,  0,  'Arial', 12, '#1a1a1a');
doc.addCharacter('e', 8,  0,  'Arial', 12, '#1a1a1a'); // shares same CharacterStyle
doc.addCharacter('!', 16, 0,  'Arial', 12, '#1a1a1a', true, false); // bold → new style

// 3. Inspect efficiency
console.log(doc.characterCount);   // 3
console.log(doc.uniqueStyleCount); // 2 (plain + bold)

// 4. Verify identity — two lookups for same style return same object
const s1 = factory.getStyle('Arial', 12, '#1a1a1a');
const s2 = factory.getStyle('Arial', 12, '#1a1a1a');
console.log(s1 === s2); // true

// 5. Functional variant — same mechanics, closure-based
const { getStyle, poolSize } = createStylePool();
const bold   = getStyle('Arial', 14, '#000', true, false);
const italic = getStyle('Arial', 14, '#000', false, true);
console.log(poolSize()); // 2
```

### Extension Points

To add a new renderer that uses the same flyweights:

```typescript
// A WebGL renderer needs the same CharacterStyle data
function renderToCanvas(ctx: CanvasRenderingContext2D, char: Character): void {
  const { style } = char;                // access the shared flyweight
  ctx.font = `${style.bold ? 'bold ' : ''}${style.sizePt}px ${style.font}`;
  ctx.fillStyle = style.color;
  ctx.fillText(char.char, char.x, char.y);  // position is extrinsic — passed at call time
}
// CharacterStyle doesn't change — you just use it in a new way
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Flyweight, pp. 196–202):

1. **Space savings.** The savings depend on: (a) the reduction in total instances due to sharing, and (b) how much intrinsic vs. extrinsic state each object holds. Savings are greatest when there are huge numbers of objects with little truly unique state.
2. **Run-time cost for extrinsic state.** You've moved intrinsic state into flyweights, but extrinsic state has to live somewhere. It must be computed, stored, or passed by the client. This adds time (computing keys, looking up the pool) and potentially space (if extrinsic state grows).
3. **Complexity.** Flyweight introduces indirection: the factory, the pool, the key generation. For small collections this is pure overhead. The pattern is only worthwhile under genuine memory pressure from large object counts.
4. **Immutability required.** Flyweights must be immutable — if one object in the pool changed, it would change the apparent state of every context referencing it. This constraint can conflict with natural object design.

### TypeScript-Specific Considerations

- **Key generation**: The `StyleKey` (a string) is the pool lookup mechanism. It must be injective — no two distinct style combinations should produce the same key. Pipe-delimited strings work; JSON.stringify is simpler but slower.
- **Type safety**: Exposing `ReadonlyMap<StyleKey, CharacterStyle>` from the factory ensures callers can inspect the pool without mutating it.
- **Functional variant**: `createStylePool()` returns a closure with the same mechanics as the class-based factory. Useful in functional or module-level code where instantiating a class is awkward.
- **Weak references**: In environments with very long-lived processes, consider `WeakRef<CharacterStyle>` in the pool to allow GC of styles no longer in use. The standard `Map` prevents GC of any pooled object.

### Real-World Usage in the Wild

- **Java's `String.intern()`**: The JVM maintains a string pool. Interned strings with the same value point to the same object in memory. This is the canonical Flyweight implementation in a standard library.
- **React's reconciler**: React reuses fiber nodes (internal objects representing UI components) across renders rather than creating new objects on every update. The virtual DOM diffing reuses the flyweight-like node structure.
- **Three.js `BufferGeometry`**: In WebGL rendering, geometry (vertex buffers, index buffers) is expensive. Three.js allows multiple `Mesh` objects to share a single `BufferGeometry` instance. The geometry is intrinsic (shared); position/rotation/scale of each mesh are extrinsic.
- **Font glyph caches**: Every font renderer (HarfBuzz, CoreText, DirectWrite) maintains a glyph cache. Each distinct glyph shape is rendered once and cached. Drawing 1,000 letter 'e' characters shares a single rasterized glyph bitmap — the positions are extrinsic.
- **Game engines — tile maps**: In 2D tile-based games, a `Tile` stores the tileset sprite and collision properties (intrinsic/shared). Each map cell stores only its grid position and a reference to the shared `Tile` object. A 500×500 map with 200 tile types uses 200 `Tile` objects, not 250,000.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Complement | Flyweight is often used with Composite to implement shared leaf nodes in a tree structure. The leaf nodes (characters, icons) are flyweights; the composite nodes (paragraphs, rows) are not shared. |
| Strategy | Optimization target | Stateless Strategy objects are natural candidates for Flyweight sharing. A single `SortStrategy` instance can serve all sorting contexts simultaneously. |
| Singleton | Structural overlap | A Flyweight with only one variant is essentially a Singleton. The distinction: Singleton limits instances to one; Flyweight limits instances to one *per unique intrinsic state*. |
| Factory Method | Creation complement | The FlyweightFactory uses a Factory Method (or simple conditional) to create new flyweights on cache miss. The factory is what makes sharing transparent to the client. |
| Proxy | Contrast | Proxy controls access to a single target object. Flyweight shares one object among many contexts. Different intent: Proxy is about access control; Flyweight is about memory efficiency. |

### Key Design Insights

1. **The split is the pattern.** Identifying what is intrinsic (can be shared) vs extrinsic (must stay with the context) is the hardest and most important design decision. Get this wrong and either sharing is impossible or the flyweight becomes unusable.
2. **Immutability is non-negotiable.** A mutable flyweight is a bug waiting to happen. If one caller changes the shared object, all callers see the change. Use `readonly` everywhere on flyweight fields.
3. **Key design matters.** The cache key must be injective (unique per distinct state). A collision means two logically different styles return the same object. Use a deterministic, canonical string representation.
4. **Don't apply prematurely.** Flyweight is an optimization pattern. Apply it when profiling shows memory pressure from object counts — not before. The complexity cost is real.
