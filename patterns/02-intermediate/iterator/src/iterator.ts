/**
 * Iterator Pattern — Multi-collection Traversal Domain
 *
 * Intent (GoF): Provide a way to access the elements of an aggregate object
 * sequentially without exposing its underlying representation.
 *
 * Participants:
 *   - Iterator<T>          : the Iterator interface (next, hasNext, Symbol.iterator)
 *   - ArrayIterator<T>     : ConcreteIterator over a plain array
 *   - LinkedList<T>        : Aggregate — a custom linked list
 *   - LinkedListIterator<T>: ConcreteIterator over a linked list
 *   - TreeNode<T>          : Aggregate — a binary tree node
 *   - InOrderIterator<T>   : ConcreteIterator — in-order traversal of a BST
 *   - ReverseIterator<T>   : Decorator that reverses any Iterator
 *
 * TypeScript insight: implementing [Symbol.iterator]() makes any aggregate
 * work natively with for...of, spread, and destructuring — the language's
 * built-in Iterator protocol is a first-class instance of this pattern.
 */

// ─── Iterator Interface ───────────────────────────────────────────────────────

/**
 * Iterator<T> — the stable abstraction all concrete iterators must satisfy.
 *
 * We extend the built-in JavaScript IterableIterator<T> protocol so that
 * any class implementing this interface works natively with `for...of`,
 * spread (`[...iter]`), and destructuring — no adapter needed.
 *
 * The `hasNext()` method is a convenience on top of the native protocol,
 * mirroring the classic GoF cursor-style API.
 */
export interface Iterator<T> extends globalThis.Iterator<T>, Iterable<T> {
  /** Advance and return the next element (native JS protocol). */
  next(): IteratorResult<T>;

  /** Returns true if there are more elements to traverse. */
  hasNext(): boolean;

  /**
   * Return this iterator as an ES6 iterable so it works with `for...of`.
   * Concrete implementations return `this`.
   */
  [Symbol.iterator](): globalThis.Iterator<T>;
}

// ─── ConcreteIterator 1: ArrayIterator ───────────────────────────────────────

/**
 * ArrayIterator<T> — ConcreteIterator.
 *
 * Wraps a plain JavaScript array and exposes it via the Iterator interface.
 * Clients can use `for...of` directly without ever knowing it is an array.
 *
 * This demonstrates the most basic form: hiding a trivial structure behind
 * the Iterator interface so all collections are treated uniformly.
 */
export class ArrayIterator<T> implements Iterator<T> {
  private index = 0;

  constructor(private readonly items: readonly T[]) {}

  /** Returns true while the cursor has not reached the end. */
  hasNext(): boolean {
    return this.index < this.items.length;
  }

  /**
   * Advance the cursor and return the next element.
   * Returns `{ done: true, value: undefined }` when exhausted —
   * this is the native JS iterator protocol.
   */
  next(): IteratorResult<T> {
    if (!this.hasNext()) {
      return { done: true, value: undefined as unknown as T };
    }
    return { done: false, value: this.items[this.index++] };
  }

  /** Makes `for...of` and spread work natively. */
  [Symbol.iterator](): globalThis.Iterator<T> {
    return this;
  }
}

// ─── Aggregate + ConcreteIterator 2: LinkedList ───────────────────────────────

/**
 * ListNode<T> — internal node for the linked list.
 * Intentionally not exported: clients should not depend on node internals.
 */
interface ListNode<T> {
  value: T;
  next: ListNode<T> | null;
}

/**
 * LinkedList<T> — Aggregate.
 *
 * A singly-linked list that exposes an iterator without exposing node
 * internals. Client code never dereferences `.next` on a ListNode —
 * it only calls `iterator.next()` on the LinkedListIterator.
 *
 * Implements the ES6 Iterable protocol directly so `for...of` works on
 * the list itself — a common production pattern.
 */
export class LinkedList<T> implements Iterable<T> {
  private head: ListNode<T> | null = null;
  private _size = 0;

  /** Append a value to the end of the list. */
  append(value: T): void {
    const node: ListNode<T> = { value, next: null };
    if (!this.head) {
      this.head = node;
    } else {
      let current = this.head;
      while (current.next) current = current.next;
      current.next = node;
    }
    this._size++;
  }

  /** Number of elements in the list. */
  get size(): number {
    return this._size;
  }

  /**
   * Create and return an iterator for this list.
   * This is the classic GoF `createIterator()` factory method on the Aggregate.
   */
  createIterator(): LinkedListIterator<T> {
    return new LinkedListIterator<T>(this.head);
  }

  /**
   * ES6 Iterable protocol: return the iterator so `for...of` works on
   * the LinkedList directly (in addition to calling createIterator()).
   */
  [Symbol.iterator](): globalThis.Iterator<T> {
    return this.createIterator();
  }
}

/**
 * LinkedListIterator<T> — ConcreteIterator for LinkedList.
 *
 * Traverses the linked list by following `.next` pointers internally.
 * Client code never sees the node structure.
 */
export class LinkedListIterator<T> implements Iterator<T> {
  private current: ListNode<T> | null;

  constructor(head: ListNode<T> | null) {
    this.current = head;
  }

  hasNext(): boolean {
    return this.current !== null;
  }

  next(): IteratorResult<T> {
    if (!this.hasNext() || !this.current) {
      return { done: true, value: undefined as unknown as T };
    }
    const value = this.current.value;
    this.current = this.current.next;
    return { done: false, value };
  }

  [Symbol.iterator](): globalThis.Iterator<T> {
    return this;
  }
}

// ─── Aggregate + ConcreteIterator 3: Binary Tree ─────────────────────────────

/**
 * TreeNode<T> — a node in a binary tree.
 *
 * Exported so clients can build trees. The tree structure is exposed at this
 * level, but traversal order is fully encapsulated in the iterator.
 */
export class TreeNode<T> {
  constructor(
    public readonly value: T,
    public left: TreeNode<T> | null = null,
    public right: TreeNode<T> | null = null,
  ) {}
}

/**
 * InOrderIterator<T> — ConcreteIterator.
 *
 * Traverses a binary tree in-order (left → root → right) using an explicit
 * stack, making it resumable — unlike recursive traversal, it can yield
 * one element at a time via `next()`.
 *
 * Client code using `for...of` doesn't know whether it's iterating over
 * an array, a linked list, or a binary tree — the iterator hides all of that.
 */
export class InOrderIterator<T> implements Iterator<T> {
  private readonly stack: TreeNode<T>[] = [];
  private current: TreeNode<T> | null;

  constructor(root: TreeNode<T> | null) {
    this.current = root;
  }

  hasNext(): boolean {
    return this.current !== null || this.stack.length > 0;
  }

  next(): IteratorResult<T> {
    // Descend as far left as possible, pushing nodes onto the stack
    while (this.current) {
      this.stack.push(this.current);
      this.current = this.current.left;
    }

    if (this.stack.length === 0) {
      return { done: true, value: undefined as unknown as T };
    }

    const node = this.stack.pop()!;
    // Move to the right subtree for the next call
    this.current = node.right;
    return { done: false, value: node.value };
  }

  [Symbol.iterator](): globalThis.Iterator<T> {
    return this;
  }
}

// ─── Decorator: ReverseIterator ───────────────────────────────────────────────

/**
 * ReverseIterator<T> — Decorator Iterator.
 *
 * Wraps any Iterator<T>, eagerly collects all elements, then iterates them
 * in reverse. This demonstrates the Decorator pattern within Iterator:
 * the client sees exactly the same Iterator interface, with reversed order.
 *
 * Trade-off: must eagerly consume the source iterator (O(n) space).
 * Appropriate when the source is bounded and fully in-memory.
 */
export class ReverseIterator<T> implements Iterator<T> {
  private readonly reversed: T[];
  private index: number;

  constructor(source: Iterator<T>) {
    // Eagerly collect all elements from the source
    const collected: T[] = [];
    for (const item of source) {
      collected.push(item);
    }
    this.reversed = collected.reverse();
    this.index = 0;
  }

  hasNext(): boolean {
    return this.index < this.reversed.length;
  }

  next(): IteratorResult<T> {
    if (!this.hasNext()) {
      return { done: true, value: undefined as unknown as T };
    }
    return { done: false, value: this.reversed[this.index++] };
  }

  [Symbol.iterator](): globalThis.Iterator<T> {
    return this;
  }
}

// ─── Functional Variant: Generator Iterators ─────────────────────────────────

/**
 * Functional Iterators via Generator Functions.
 *
 * TypeScript generator functions ARE iterators — they implement the full
 * IterableIterator protocol natively. `function*` syntax eliminates the class
 * boilerplate while keeping the same encapsulation of traversal order.
 *
 * These generators can be used in `for...of` loops directly.
 */

/**
 * arrayGenerator — yields every element of an array.
 * The simplest possible functional iterator.
 */
export function* arrayGenerator<T>(items: readonly T[]): Generator<T> {
  for (const item of items) {
    yield item;
  }
}

/**
 * inOrderTraversal — generator that yields tree elements in-order.
 *
 * Recursive generators are elegant for tree traversal.
 * `yield*` delegates to a sub-generator, threading the generator protocol
 * through the recursive calls without manual stack management.
 */
export function* inOrderTraversal<T>(node: TreeNode<T> | null): Generator<T> {
  if (!node) return;
  yield* inOrderTraversal(node.left);
  yield node.value;
  yield* inOrderTraversal(node.right);
}

/**
 * preOrderTraversal — generator that yields tree elements pre-order (root first).
 * Demonstrates that traversal order is a separate concern from the data structure.
 */
export function* preOrderTraversal<T>(node: TreeNode<T> | null): Generator<T> {
  if (!node) return;
  yield node.value;
  yield* preOrderTraversal(node.left);
  yield* preOrderTraversal(node.right);
}

/**
 * linkedListGenerator — yields all elements from a LinkedList via its iterator.
 * Wraps the aggregate's iterator in a generator for composability.
 */
export function* linkedListGenerator<T>(list: LinkedList<T>): Generator<T> {
  for (const item of list) {
    yield item;
  }
}

/**
 * filterIterator — a higher-order generator that filters another iterable.
 * Demonstrates that generators compose naturally — the Iterator pattern
 * equivalent of Array.prototype.filter but lazy (processes one element at a time).
 */
export function* filterIterator<T>(
  source: Iterable<T>,
  predicate: (item: T) => boolean,
): Generator<T> {
  for (const item of source) {
    if (predicate(item)) yield item;
  }
}

/**
 * mapIterator — a higher-order generator that transforms another iterable.
 * Lazy equivalent of Array.prototype.map.
 */
export function* mapIterator<T, U>(
  source: Iterable<T>,
  transform: (item: T) => U,
): Generator<U> {
  for (const item of source) {
    yield transform(item);
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Iterator Pattern Demo — Multi-collection Traversal');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant ──────────────────────────────────────────────────────────

  console.log('\n── ArrayIterator ────────────────────────────────────────');
  const arrayIter = new ArrayIterator([10, 20, 30, 40, 50]);
  for (const n of arrayIter) {
    process.stdout.write(`${n} `);
  }
  console.log();

  console.log('\n── LinkedListIterator ───────────────────────────────────');
  const list = new LinkedList<string>();
  ['alpha', 'beta', 'gamma', 'delta'].forEach(v => list.append(v));
  for (const word of list) {
    process.stdout.write(`${word} `);
  }
  console.log();
  console.log('List size:', list.size);

  console.log('\n── InOrderIterator (BST) ────────────────────────────────');
  //       4
  //      / \
  //     2   6
  //    / \ / \
  //   1  3 5  7
  const root = new TreeNode(4,
    new TreeNode(2, new TreeNode(1), new TreeNode(3)),
    new TreeNode(6, new TreeNode(5), new TreeNode(7)),
  );
  const treeIter = new InOrderIterator(root);
  for (const n of treeIter) {
    process.stdout.write(`${n} `); // expected: 1 2 3 4 5 6 7
  }
  console.log();

  console.log('\n── ReverseIterator (decorates ArrayIterator) ────────────');
  const reversed = new ReverseIterator(new ArrayIterator([1, 2, 3, 4, 5]));
  for (const n of reversed) {
    process.stdout.write(`${n} `); // expected: 5 4 3 2 1
  }
  console.log();

  console.log('\n── Same for...of loop, three collection types ───────────');
  const collections: Array<[string, Iterable<number>]> = [
    ['Array', new ArrayIterator([100, 200, 300])],
    ['LinkedList', (() => { const l = new LinkedList<number>(); [100,200,300].forEach(v=>l.append(v)); return l; })()],
    ['Tree (in-order)', new InOrderIterator(new TreeNode(200, new TreeNode(100), new TreeNode(300)))],
  ];

  for (const [name, collection] of collections) {
    process.stdout.write(`${name}: `);
    for (const item of collection) {
      process.stdout.write(`${item} `);
    }
    console.log();
  }

  // ── Functional / Generator Variant ───────────────────────────────────────

  console.log('\n── Generator: inOrderTraversal ──────────────────────────');
  const generatorResult = [...inOrderTraversal(root)];
  console.log('In-order:', generatorResult); // [1, 2, 3, 4, 5, 6, 7]

  console.log('\n── Generator: preOrderTraversal ─────────────────────────');
  console.log('Pre-order:', [...preOrderTraversal(root)]); // [4, 2, 1, 3, 6, 5, 7]

  console.log('\n── Generator: filterIterator (lazy) ─────────────────────');
  const evenNumbers = filterIterator(new ArrayIterator([1, 2, 3, 4, 5, 6]), n => n % 2 === 0);
  console.log('Even:', [...evenNumbers]); // [2, 4, 6]

  console.log('\n── Generator: mapIterator (lazy) ────────────────────────');
  const doubled = mapIterator(new ArrayIterator([1, 2, 3, 4]), n => n * 2);
  console.log('Doubled:', [...doubled]); // [2, 4, 6, 8]

  console.log('\n── Generator: compose filter + map (pipeline) ───────────');
  const evenDoubled = mapIterator(
    filterIterator(new ArrayIterator([1, 2, 3, 4, 5, 6]), n => n % 2 === 0),
    n => n * 2,
  );
  console.log('Even × 2:', [...evenDoubled]); // [4, 8, 12]

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: for...of loop was identical for all');
  console.log('  three collection types. No collection detail leaked.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo only when this file is executed directly (not when imported)
const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] !== undefined &&
  new URL(import.meta.url).pathname === process.argv[1];

if (isMain) {
  demo().catch(console.error);
}
