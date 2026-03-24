# Memento

## Design Scenario (設計情境)

> **EN**: Your image editor lets users make 50 edits and undo any of them. The image state is complex (layers, filters, blend modes). You need to snapshot state so users can restore it, without exposing the editor's internal representation to the undo stack.
> **中文**: 你的圖像編輯器讓使用者進行 50 次編輯並可以還原任一步驟。圖像狀態很複雜（圖層、濾鏡、混合模式）。你需要快照狀態讓使用者能夠還原，但不能將編輯器的內部結構暴露給還原堆疊。

---

## [R] Requirements Exploration

### Core Problem

An image editor maintains complex internal state: layers, active layer, filters with intensities, blend modes, opacity. Users need to undo any of their last 50 actions. The naive approach — giving the undo stack direct access to the editor's state — violates encapsulation: the undo stack becomes tightly coupled to every internal field, and any change to the state structure breaks the undo system.

The Memento pattern solves this by introducing an opaque token. The Originator (ImageEditor) serializes its own state into a Memento and deserializes it back — no other object ever reads or writes the Memento's internals. The Caretaker (EditHistory) holds a stack of Mementos but treats each one as a black box. This preserves encapsulation: the Caretaker depends only on `push()` and `pop()`, never on what's inside.

### When to Use This Pattern

- You need to implement undo/redo without exposing the object's implementation details
- A snapshot of an object's state must be saved and restored at a later time
- The state is complex enough that exposing it via public getters/setters would leak implementation details
- You want to isolate the "who stores the snapshot" concern from the "how to serialize/restore" concern

### When NOT to Use It

- The state is large and copying it is expensive — consider diffing or flyweight approaches
- The state can be reconstructed by replaying commands — prefer Command + replay over Memento
- The object's state is already externalized (e.g., a Redux store) — the pattern is redundant
- You only need a single-level undo — a simple backup field is simpler than a full Memento stack

---

## [A] Architecture

### Classification

- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Encapsulate what varies — externalize an object's state without exposing its internal representation, enabling restoration without coupling

### Structure

```
┌─────────────────────────────────┐
│          ImageEditor            │  ← Originator
│─────────────────────────────────│
│ - state: ImageState (private)   │
│─────────────────────────────────│
│ + save(label?): ImageMemento    │──────┐ creates
│ + restore(m: ImageMemento): void│◄─────┘
│ + addLayer(name): void          │
│ + setFilter(name, int): void    │
│ + setOpacity(n): void           │
└─────────────────────────────────┘
              ▲ only Originator can read Memento internals
              │
┌─────────────────────────────────┐
│         ImageMemento            │  ← Memento
│─────────────────────────────────│
│ #state: ImageState  (hard priv) │  ← opaque to everyone else
│ + timestamp: Date               │  ← Caretaker can see these
│ + label: string                 │  ← Caretaker can see these
│─────────────────────────────────│
│ + getState(): ImageState        │  ← only callable by Originator
└─────────────────────────────────┘
              △
              │ stores (opaque tokens)
┌─────────────────────────────────┐
│          EditHistory            │  ← Caretaker
│─────────────────────────────────│
│ - stack: ImageMemento[]         │
│─────────────────────────────────│
│ + push(m: ImageMemento): void   │
│ + pop(): ImageMemento | undef   │
│ + peek(): ImageMemento | undef  │
│ + listSnapshots(): Summary[]    │  ← label + timestamp only
└─────────────────────────────────┘
```

### Participants

| Role | Class | Description |
|------|-------|-------------|
| Originator | `ImageEditor` | Owns the state. Creates mementos via `save()`. Restores from them via `restore()`. The only class that can read `ImageMemento#state`. |
| Memento | `ImageMemento` | Opaque snapshot. Uses a hard-private field (`#state`) to prevent any external access. Exposes only `label` and `timestamp` publicly. |
| Caretaker | `EditHistory` | Manages the stack of mementos. Never reads or modifies their contents. Responsible for the undo policy (stack size, eviction). |

### Collaborations

The sequence for a save-then-restore cycle:

1. User triggers "save checkpoint" → client calls `editor.save('label')`.
2. `ImageEditor` constructs a new `ImageMemento` with a deep-frozen copy of its internal `ImageState`.
3. Client passes the memento to `history.push(memento)` — the Caretaker stores it, never reading its contents.
4. User makes further edits to `ImageEditor`.
5. User triggers "undo" → client calls `const m = history.pop()` then `editor.restore(m)`.
6. `ImageEditor.restore()` calls `memento.getState()` (the only caller that knows this method exists) and replaces its internal state with the snapshot.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Internal to ImageEditor — the Caretaker never sees this
interface ImageState {
  readonly layers: readonly string[];
  readonly activeLayer: string | null;
  readonly filters: readonly Filter[];
  readonly blendMode: BlendMode;
  readonly opacity: number;
}

interface Filter {
  readonly name: string;
  readonly intensity: number; // 0–100
}

type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';

// The Memento — opaque token
class ImageMemento {
  readonly #state: ImageState;  // hard-private: only ImageEditor can call getState()
  readonly timestamp: Date;     // Caretaker can see: metadata only
  readonly label: string;       // Caretaker can see: metadata only
  getState(): ImageState { return this.#state; } // @internal
}

// The Caretaker's view of a snapshot
interface SnapshotSummary {
  readonly label: string;
  readonly timestamp: Date;
}
```

### Type Relationships

- `ImageState` is the internal value object — private to the Originator module
- `ImageMemento` wraps `ImageState` behind a hard-private field — only `ImageEditor` can get it back out
- `EditHistory` holds `ImageMemento[]` but its API only accepts and returns the opaque type
- `SnapshotSummary` is what the Caretaker exposes to UI — label and timestamp, never state

---

## [I] Interface Definition

### Public API

```typescript
// Originator
const editor = new ImageEditor('Background');
editor.addLayer('Shadows');
editor.setFilter('blur', 30);
editor.setOpacity(80);

// Save a snapshot
const checkpoint = editor.save('before risky edits');

// Caretaker stores it — never reads it
const history = new EditHistory(50);
history.push(checkpoint);

// Make more edits...
editor.addLayer('Overlay');
editor.setFilter('sharpen', 95);

// Undo — Caretaker retrieves, Originator restores
const snap = history.pop();
if (snap) editor.restore(snap);
// Editor is now back to the state at 'before risky edits'

// Caretaker metadata (non-sensitive)
history.listSnapshots(); // [{ label: string, timestamp: Date }]
```

### Extension Points

To add a new operation (e.g., `addAdjustmentLayer`):

1. Update `ImageState` to include the new field.
2. Update `ImageEditor`'s methods — the Memento mechanism requires zero changes.
3. The Caretaker (`EditHistory`) requires zero changes — it never knew about the state structure.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Memento, pp. 283–291):

1. **Preserving encapsulation boundaries.** Memento avoids exposing the Originator's internal structure. Other objects can only use `push()` and `pop()` — they never touch the stored state directly.
2. **Simplifies the Originator.** Clients that manage history don't need to track changes themselves. The Originator handles all serialization/deserialization.
3. **Using mementos might be expensive.** Copying all state is O(n) in state size. For large image states (actual pixel buffers, not just metadata), delta compression or copy-on-write structures are necessary. The pattern is the right shape but the snapshot strategy needs tuning.
4. **Defining narrow vs. wide interfaces.** The Caretaker sees a "narrow" interface (label, timestamp). The Originator sees the "wide" interface (full state access). TypeScript's `#` private fields enforce this structurally — no casting or discipline required.
5. **Hidden costs of caretaker maintenance.** The Caretaker is responsible for deleting mementos when they're no longer needed. Failing to evict old snapshots causes unbounded memory growth. `EditHistory.maxSize` addresses this.

### TypeScript-Specific Considerations

- **Hard-private fields (`#state`)**: Unlike `private` (TypeScript-only, erased at runtime), `#` fields are enforced by the JavaScript runtime. Casting to `any` does not expose them — they're genuinely inaccessible outside the class. This makes the encapsulation contractual, not just conventional.
- **`Object.freeze` + `structuredClone`**: The functional variant shows that a "memento" can be a plain frozen object rather than a class instance. `structuredClone` handles deep copying of nested arrays/objects. `Object.freeze` prevents accidental mutation of the snapshot.
- **Readonly interfaces**: `ImageState` uses `readonly` on every field and `readonly string[]` for array fields. This prevents the Originator itself from accidentally mutating a snapshot it just retrieved.
- **Discriminated union for undo history**: For simple cases (only one type of state), an array of snapshots works. For complex apps with multiple Originators, a union of Memento types can be stored in a single heterogeneous history stack.

### Real-World Usage in the Wild

- **Redux DevTools time-travel**: Redux's state history is a Memento stack. Each dispatched action stores the state snapshot (or a diff). DevTools lets you jump to any past state. The store (Originator) serializes state; DevTools (Caretaker) stores it as JSON — it never interprets the state, just holds it.
- **`git stash`**: Git stash is a caretaker. `git stash push` saves the working tree state (Originator creates Memento); `git stash pop` restores it. The stash stack doesn't know what changed — it holds opaque diffs.
- **Browser `history.pushState()`**: `pushState(state, ...)` stores arbitrary state (the Memento) associated with a URL. The browser (Caretaker) holds it until `popstate`. Your app (Originator) reads `event.state` on `popstate` to restore UI. The browser never parses `state` — it's an opaque blob.
- **Database transactions + savepoints**: `SAVEPOINT my_point` followed by `ROLLBACK TO SAVEPOINT my_point` is Memento: the DB engine (Originator) captures its internal page/lock state at the savepoint; the transaction coordinator (Caretaker) holds the identifier; `ROLLBACK TO` triggers the restoration.
- **Figma / design tool version history**: Every auto-save is a memento. The version panel (Caretaker) lists timestamps and labels. Clicking a version asks the engine (Originator) to restore its document state from the snapshot. The version panel never reads document contents — only metadata.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Command | Complement | Command encapsulates operations; Memento encapsulates state. Combine them for full undo/redo: Command records *what happened*, Memento records *what it looked like before*. Either alone is incomplete for complex undo. |
| State | Contrast | State changes the *behavior* of an object based on internal transitions. Memento captures and restores the *data* of an object at a point in time. State is about polymorphic behavior; Memento is about snapshotting values. |
| Prototype | Alternative | If copying is cheap and the full state is accessible, `clone()` (Prototype) achieves the same snapshot effect without a separate Memento class. Prefer Memento when the state must stay private. |
| Iterator | Complement | An iterator over a Caretaker's history stack lets you browse snapshots without exposing the internal array. Useful for undo-history panels that need to display snapshots as a navigable list. |
| Flyweight | Optimization | When multiple snapshots share large common substructures (e.g., the same base pixel layer), Flyweight lets them share a reference instead of deep-copying. Reduces snapshot memory at the cost of implementation complexity. |

### Key Design Insights

1. **The encapsulation boundary is the pattern.** Memento's value is not "save state" — that's trivial. Its value is "save state without exposing it." If the Caretaker can read the Memento's internals, the pattern has failed its core purpose.
2. **Hard-private fields (`#`) are the right tool in TypeScript/JS.** `private` is compile-time only. Use `#` when the encapsulation contract must hold at runtime — especially if the Caretaker lives in a different module that might import the type.
3. **Don't snapshot what you don't need to restore.** If the editor's canvas pixels are expensive to copy, store only the operation log and replay it. Memento snapshots are best for small, structured state; Command replay is better for large, derivable state.
4. **The Caretaker owns the undo policy, not the Originator.** Maximum undo depth, eviction strategy (LIFO vs. named snapshots vs. branching history) — all of this belongs in the Caretaker. The Originator just knows how to serialize and deserialize itself.
