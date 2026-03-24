# Iterator

## Design Scenario (設計情境)

> **EN**: You have multiple collection types (array, linked list, binary tree, file system hierarchy). Client code needs to traverse all of them with the same `for...of` loop syntax, without knowing the underlying data structure. How do you design this so adding a new collection type requires zero changes to any traversal code?
> **中文**: 你有多種集合型別（陣列、鏈結串列、二元樹、檔案系統層級結構）。客戶端程式碼需要用相同的 `for...of` 語法遍歷所有集合，不需要了解底層的資料結構。你如何設計系統，使得新增集合型別不需要修改任何遍歷程式碼？

---

## [R] Requirements Exploration

### Core Problem

Every data structure has a natural traversal — arrays use an index, linked lists follow `.next` pointers, trees use recursive descent, graphs use BFS/DFS queues. If client code is written against these traversal mechanisms directly, it is coupled to each structure's internals. A function that processes an array (`for (let i = 0; i < arr.length; i++)`) cannot be reused for a linked list without modification.

The Iterator pattern solves this by extracting traversal into a separate object — the iterator — that hides how it moves through the aggregate. The aggregate exposes a factory method (`createIterator()` or `[Symbol.iterator]()`) that returns the iterator. Client code only calls `iterator.next()`, completely decoupled from the structure's internals.

TypeScript and JavaScript have first-class support for this pattern: the `[Symbol.iterator]()` protocol means any object implementing it works natively with `for...of`, spread (`[...collection]`), and destructuring. Generator functions (`function*`) are iterators by definition — they implement the full protocol without any boilerplate.

### When to Use This Pattern
- You need to traverse different aggregate types with the same client code
- You want to hide the representation of an aggregate (linked list nodes, tree pointers, etc.)
- You need multiple simultaneous traversals of the same aggregate (two independent iterators on one collection)
- You want to provide a standard traversal interface so your type works natively with language features (`for...of`, spread, `Array.from`)
- You need to implement lazy, on-demand traversal (e.g., infinite sequences, large datasets)

### When NOT to Use It
- You only have one collection type and never need to swap them — a plain array and `for` loop is clearer
- The collection is always an array and TypeScript's built-in array methods (`map`, `filter`, `reduce`) fully cover your needs
- Performance is critical and the iterator protocol's function call overhead per element is measurable (rare in practice)

---

## [A] Architecture

### Classification
- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Separate traversal behavior from the aggregate it traverses — the iterator encapsulates "where am I and how do I move?" independently of "what am I made of?"

### Structure

```
┌────────────────────────────────────┐
│            Client code             │
│────────────────────────────────────│
│  for (const item of collection) { │
│    process(item);                  │
│  }                                 │
└────────────────┬───────────────────┘
                 │ uses (via for...of / createIterator())
                 ▼
       ┌──────────────────────┐
       │   <<interface>>      │
       │     Iterator<T>      │
       │──────────────────────│
       │ + next(): Result<T>  │
       │ + hasNext(): boolean │
       │ + [Symbol.iterator]  │
       └──────────┬───────────┘
                  △ implements
      ┌───────────┼──────────────────────┐
      │           │                      │
      ▼           ▼                      ▼
ArrayIterator  LinkedList          InOrderIterator
               Iterator<T>         (BST traversal)

                       ┌──────────────────────┐
                       │   ReverseIterator<T> │  ← Decorator
                       │──────────────────────│
                       │ wraps: Iterator<T>   │
                       └──────────────────────┘

┌──────────────────────┐    ┌──────────────────────┐
│     LinkedList<T>    │    │     TreeNode<T>       │
│──────────────────────│    │──────────────────────│
│ + append(value): void│    │ + value: T            │
│ + createIterator()   │    │ + left: TreeNode|null │
│ + [Symbol.iterator]  │    │ + right: TreeNode|null│
└──────────────────────┘    └──────────────────────┘
       Aggregate                    Aggregate
```

### Participants
| Role | Description |
|------|-------------|
| `Iterator<T>` | Interface: `next()`, `hasNext()`, `[Symbol.iterator]()` — the contract client code depends on |
| `ArrayIterator<T>` | ConcreteIterator: wraps an array, cursor-based traversal |
| `LinkedList<T>` | Aggregate: custom linked list, exposes `createIterator()` and `[Symbol.iterator]()` |
| `LinkedListIterator<T>` | ConcreteIterator: follows `.next` pointers without exposing them to clients |
| `TreeNode<T>` | Aggregate: binary tree node, used as root passed to `InOrderIterator` |
| `InOrderIterator<T>` | ConcreteIterator: in-order traversal using an explicit stack (resumable, one element per `next()`) |
| `ReverseIterator<T>` | Decorator: wraps any Iterator and yields elements in reverse order |

### Collaborations

1. Client asks the Aggregate for an iterator: `collection[Symbol.iterator]()` or `list.createIterator()`.
2. Client calls `iterator.next()` in a `for...of` loop (or manually).
3. `ConcreteIterator.next()` advances its internal cursor (index, node pointer, or stack) and returns `{ done: false, value: T }`.
4. When exhausted, `next()` returns `{ done: true, value: undefined }` and `hasNext()` returns `false`.
5. `ReverseIterator` wraps step 1–4: it eagerly drains the source iterator, reverses the buffer, then re-exposes it via the same protocol.
6. Generator functions satisfy the same protocol natively — `function* inOrderTraversal()` returns a `Generator<T>` which is also an `IterableIterator<T>`.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The Iterator interface — extends the built-in JS protocol
interface Iterator<T> extends globalThis.Iterator<T>, Iterable<T> {
  next(): IteratorResult<T>;  // native JS protocol
  hasNext(): boolean;         // classic GoF convenience method
  [Symbol.iterator](): globalThis.Iterator<T>;  // makes for...of work
}

// IteratorResult<T> is a TypeScript built-in:
// { done: false; value: T } | { done: true; value: undefined }

// Aggregate factory method (classic GoF style)
interface Aggregate<T> {
  createIterator(): Iterator<T>;
}
```

### Type Relationships

- `Iterator<T>` extends **both** `globalThis.Iterator<T>` (native `next()` protocol) and `Iterable<T>` (native `[Symbol.iterator]()`)
- `ArrayIterator<T>`, `LinkedListIterator<T>`, `InOrderIterator<T>` **implement** `Iterator<T>`
- `ReverseIterator<T>` **implements** `Iterator<T>` and **wraps** another `Iterator<T>` (Decorator)
- `LinkedList<T>` **implements** `Iterable<T>` directly (no separate Aggregate interface needed — the protocol is the interface)
- Generator functions return `Generator<T>` which TypeScript types as `IterableIterator<T>` — compatible with `Iterable<T>` and usable in `for...of`

---

## [I] Interface Definition

### Public API

```typescript
// 1. ArrayIterator — wraps an array
const iter = new ArrayIterator([1, 2, 3]);
for (const n of iter) console.log(n);         // for...of
const all = [...new ArrayIterator([1, 2, 3])]; // spread
const [first] = new ArrayIterator([1, 2, 3]); // destructuring

// 2. LinkedList — classic GoF createIterator() + native for...of
const list = new LinkedList<string>();
list.append('a'); list.append('b');
for (const word of list) console.log(word);   // via [Symbol.iterator]
const iter2 = list.createIterator();          // explicit iterator
while (iter2.hasNext()) console.log(iter2.next().value);

// 3. Binary tree — in-order traversal
const root = new TreeNode(4,
  new TreeNode(2, new TreeNode(1), new TreeNode(3)),
  new TreeNode(6, new TreeNode(5), new TreeNode(7)),
);
for (const n of new InOrderIterator(root)) console.log(n); // 1 2 3 4 5 6 7

// 4. ReverseIterator — wraps any Iterator
const reversed = new ReverseIterator(new ArrayIterator([1, 2, 3]));
for (const n of reversed) console.log(n); // 3 2 1

// 5. Generator functions — functional iterators
for (const n of inOrderTraversal(root)) console.log(n);
const sorted = [...inOrderTraversal(root)]; // spread works

// 6. Lazy pipeline (filter + map)
const result = mapIterator(
  filterIterator(new ArrayIterator([1,2,3,4,5]), n => n % 2 === 0),
  n => n * 10,
);
console.log([...result]); // [20, 40]
```

### Extension Points

To add a new collection type (e.g., `CircularBuffer<T>`):

```typescript
class CircularBuffer<T> implements Iterable<T> {
  private readonly buffer: T[];
  private start = 0;
  private _size = 0;

  constructor(private readonly capacity: number) {
    this.buffer = new Array(capacity);
  }

  enqueue(value: T): void {
    this.buffer[(this.start + this._size) % this.capacity] = value;
    if (this._size < this.capacity) this._size++;
    else this.start = (this.start + 1) % this.capacity;
  }

  [Symbol.iterator](): globalThis.Iterator<T> {
    let i = 0;
    const { buffer, start, _size, capacity } = this as any;
    return {
      next(): IteratorResult<T> {
        if (i >= _size) return { done: true, value: undefined as any };
        return { done: false, value: buffer[(start + i++) % capacity] };
      },
    };
  }
}

// Zero changes to any client — for...of, sum(), max(), filter all just work:
const buf = new CircularBuffer<number>(3);
[1, 2, 3, 4].forEach(n => buf.enqueue(n)); // oldest entry dropped
for (const n of buf) console.log(n); // 2 3 4
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Iterator, pp. 257–271):

1. **Simplifies the Aggregate interface.** Without Iterator, the Aggregate needs methods like `first()`, `next()`, `isDone()`, `currentItem()`. With Iterator, the Aggregate just needs `createIterator()`. Traversal logic moves out of the aggregate.
2. **Multiple simultaneous traversals.** You can have two independent iterators on the same aggregate — each carries its own cursor state. Impossible with traversal methods on the aggregate itself (`this.index` would be shared).
3. **New traversal algorithms without changing the Aggregate.** `InOrderIterator` and `PreOrderIterator` both traverse the same `TreeNode` without any changes to it. New traversal strategies are new iterator classes.
4. **Robustness concern: mutation during traversal.** If the aggregate is modified while an iterator is active (insertions, deletions), the iterator's cursor may become invalid. Mitigation: version/generation counters (throw `ConcurrentModificationException`-style), or snapshot-based iterators (copy on first `next()`).
5. **Pull vs. push model.** The GoF Iterator is a *pull* model — client calls `next()`. An alternative is the Observer/EventEmitter *push* model where the collection pushes items to subscribers. Pull is better for on-demand, lazy traversal; push is better for real-time event streams.

### TypeScript-Specific Considerations

- **Native protocol integration**: Implementing `[Symbol.iterator]()` makes your type work with `for...of`, spread, `Array.from()`, `Promise.all()` (for async iterables), and every future language feature built on the Iterable protocol. This is zero-cost integration with the ecosystem.
- **Generator functions as iterators**: `function*` syntax eliminates all boilerplate. The engine handles the `{ done, value }` protocol. Use generators for complex traversal (recursive structures, infinite sequences) where class-based iterators would require manual stack management.
- **Async iterators**: `async function*` and `for await...of` apply the same pattern to asynchronous data sources (paginated APIs, event streams, file reads). The pattern scales naturally to async without structural changes.
- **`IterableIterator<T>`**: TypeScript's standard library defines this as the intersection of `Iterator<T>` and `Iterable<T>`. Our `Iterator<T>` interface mirrors this design, ensuring compatibility with all standard library functions.
- **Lazy evaluation**: Generator-based pipelines (`filterIterator`, `mapIterator`) are lazy — each element is computed on demand. This is fundamentally more efficient than `arr.filter(...).map(...)` which creates intermediate arrays. For large datasets, laziness is a correctness requirement.

### Real-World Usage in the Wild

- **JavaScript's built-in iterables**: `Array`, `Map`, `Set`, `String`, `TypedArray`, `NodeList`, `arguments` — all implement `[Symbol.iterator]()`. Every native collection in JavaScript is an instance of this pattern. `for...of` is the client code; the iterator protocol is the pattern.
- **Node.js Readable streams**: Readable streams implement `AsyncIterableIterator<Buffer>` in Node.js 12+. You can `for await...of` over a file stream one chunk at a time — the pattern applied to asynchronous I/O.
- **React Query / TanStack Query cursor pagination**: Each page fetch returns a `nextCursor`. An iterator over pages advances by calling the next page's API, hiding the HTTP calls behind `hasNext()` / `next()`. The consuming component uses the same interface regardless of whether results are local, paginated, or from a WebSocket.
- **Python's iterator protocol**: `__iter__()` / `__next__()` is Python's exact equivalent. Every `for` loop in Python uses this protocol. `itertools.chain()`, `itertools.islice()`, `itertools.filter()` are the Python equivalents of our `filterIterator` and `mapIterator` — composable lazy generators.
- **Java's `Iterable<T>` / `Iterator<T>`**: `java.util.Iterator` is the direct GoF implementation. Every `Collection` implements `Iterable<T>`. Java's `for-each` loop is syntactic sugar for `iterator.hasNext() / iterator.next()`.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Applied together | Iterator is often applied to traverse Composite structures (trees). `InOrderIterator` traverses a `TreeNode` Composite. The iterator hides whether a node is a leaf or a branch. |
| Factory Method | Creates iterators | `createIterator()` on an Aggregate is a Factory Method — the Aggregate decides which concrete iterator to create. Clients depend only on the Iterator interface. |
| Memento | Complement | An iterator can use Memento to checkpoint its cursor position, allowing traversal to be rewound. Useful for backtracking algorithms. |
| Visitor | Alternative | Visitor also separates an algorithm from a data structure. Iterator gives the client control (pull); Visitor gives the algorithm control (push/dispatch). Use Iterator when clients need to control traversal order; Visitor when you have many operations over a fixed structure. |
| Decorator | Applied to Iterator | `ReverseIterator` is an Iterator Decorator — it wraps another Iterator and changes its output, following the Decorator pattern's "wrap and extend" principle. |

### Key Design Insights

1. **`[Symbol.iterator]()` IS the GoF `createIterator()`.** TypeScript's Iterable protocol is a standardised version of the pattern. When you implement `[Symbol.iterator]()`, you get `for...of`, spread, destructuring, `Array.from()`, and generator delegation (`yield*`) for free. Always implement this, not just `createIterator()`.
2. **Generators are iterators.** `function*` eliminates the class, the state management, and the `{ done, value }` boilerplate. For recursive structures (trees, graphs, nested arrays), generators using `yield*` are dramatically simpler than class-based iterators with manual stacks. Use class-based iterators only when you need additional methods (like `reset()` or `peek()`).
3. **Lazy pipelines compose for free.** A generator-based `filterIterator` wrapping a `mapIterator` wrapping a `LinkedList` iterator processes elements one at a time, with no intermediate arrays. This is the "lazy stream" model of functional programming, built from the same Iterator interface.
4. **Common mistake — implementing hasNext() + next() but not `[Symbol.iterator]()`**. A classic GoF iterator is not a TypeScript iterable without `[Symbol.iterator]()`. Always add `[Symbol.iterator](): Iterator<T> { return this; }` to make your iterator natively composable.
