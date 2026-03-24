/**
 * Iterator Pattern — Multi-collection Traversal Example
 * ======================================================
 *
 * Run: npx tsx patterns/iterator/examples/multi-collection/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Iterator):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   function printAll(collection: unknown) {
 *     if (Array.isArray(collection)) {
 *       for (let i = 0; i < collection.length; i++) {
 *         console.log(collection[i]);
 *       }
 *     } else if (collection instanceof LinkedList) {
 *       let node = collection.head;   // must access internals!
 *       while (node) {
 *         console.log(node.value);
 *         node = node.next;           // client knows about ListNode
 *       }
 *     } else if (collection instanceof TreeNode) {
 *       function inOrder(n) { if (!n) return; inOrder(n.left); console.log(n.value); inOrder(n.right); }
 *       inOrder(collection);          // traversal logic duplicated everywhere
 *     }
 *     // Each new collection type forces another branch here — and everywhere else
 *   }
 *
 * Problems:
 *   1. Client code is coupled to each collection's internal structure
 *   2. Traversal logic is duplicated in every function that processes collections
 *   3. Adding a new collection requires modifying every traversal site
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Iterator pattern):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   Each collection exposes [Symbol.iterator]() returning an iterator object.
 *   Client code uses a single for...of loop — identical for all collection types.
 *   Adding a new collection: implement [Symbol.iterator](). Zero client changes.
 *
 *   TypeScript's built-in Iterator protocol is a first-class instance of this
 *   pattern. Generators (function*) are functional iterators with no boilerplate.
 */

import { ArrayIterator } from './iterators/index.js';
import { InOrderIterator, ReverseIterator, inOrderTraversal, preOrderTraversal } from './iterators/index.js';
import { LinkedList, TreeNode, UniqueSet } from './collections/index.js';
import { sum, max, count, aggregateStats, printAll, filterIterator, mapIterator } from './utils/index.js';
import type { LabeledCollection } from './types/index.js';

// ─── Shared fixtures ──────────────────────────────────────────────────────────

const numbers = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3];

/** Build a LinkedList<number> from a plain array. */
function makeLinkedList(source: number[]): LinkedList<number> {
  const list = new LinkedList<number>();
  source.forEach(n => list.append(n));
  return list;
}

/**
 * Build the demo BST:
 *
 *       5
 *      / \
 *     2   8
 *    / \   \
 *   1   3   9
 */
const bstRoot = new TreeNode(
  5,
  new TreeNode(2, new TreeNode(1), new TreeNode(3)),
  new TreeNode(8, null, new TreeNode(9)),
);

// ─── Main demo ────────────────────────────────────────────────────────────────

function main(): void {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  Iterator Pattern — Multi-collection Traversal Example');
  console.log('═══════════════════════════════════════════════════════════');

  // ── Step 1: The same for...of loop works for all three collections ──────────

  console.log('\n[Step 1] Same for...of loop — three completely different structures');

  const step1Collections: LabeledCollection[] = [
    { label: 'ArrayIterator',    items: new ArrayIterator(numbers) },
    { label: 'LinkedList',       items: makeLinkedList(numbers) },
    { label: 'BST (in-order)',   items: new InOrderIterator(bstRoot) },
  ];

  printAll(step1Collections);

  // ── Step 2: Generic aggregate functions work on all collections ─────────────

  console.log('\n[Step 2] Generic functions that accept any Iterable<number>');

  console.log(`  sum(array):       ${sum(new ArrayIterator(numbers))}`);
  console.log(`  sum(linked list): ${sum(makeLinkedList(numbers))}`);
  console.log(`  sum(BST):         ${sum(new InOrderIterator(bstRoot))}`);
  console.log(`  max(array):       ${max(new ArrayIterator(numbers))}`);
  console.log(`  max(BST):         ${max(new InOrderIterator(bstRoot))}`);
  console.log(`  count(array):     ${count(new ArrayIterator(numbers))}`);
  console.log(`  count(list):      ${count(makeLinkedList(numbers))}`);

  // ── Step 3: ReverseIterator — decorator that wraps any iterator ─────────────

  console.log('\n[Step 3] ReverseIterator as a decorator — wraps any Iterator');

  process.stdout.write('  Array (reversed):      ');
  for (const n of new ReverseIterator(new ArrayIterator([1, 2, 3, 4, 5]))) {
    process.stdout.write(`${n} `);
  }
  console.log();

  process.stdout.write('  BST in-order (reversed): ');
  for (const n of new ReverseIterator(new InOrderIterator(bstRoot))) {
    process.stdout.write(`${n} `);
  }
  console.log('  (descending sorted order)');

  // ── Step 4: Generator-based functional iterators ────────────────────────────

  console.log('\n[Step 4] Generator functions — functional iterators with no boilerplate');

  console.log('  BST in-order (generator):  ', [...inOrderTraversal(bstRoot)]);
  console.log('  BST pre-order (generator): ', [...preOrderTraversal(bstRoot)]);

  // ── Step 5: Lazy pipeline — filter + map without intermediate arrays ─────────

  console.log('\n[Step 5] Lazy pipeline: filter(even) -> map(x10) on LinkedList');

  const evenList = makeLinkedList([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const pipeline = mapIterator(
    filterIterator(evenList, n => n % 2 === 0),
    n => n * 10,
  );

  process.stdout.write('  Result: ');
  for (const n of pipeline) {
    process.stdout.write(`${n} `);
  }
  console.log();
  console.log('  (No intermediate array was created — each element flows through lazily)');

  // ── Step 6: Spread and destructuring work natively ──────────────────────────

  console.log('\n[Step 6] Spread and destructuring work natively on all iterators');

  const [first, second, ...rest] = new InOrderIterator(bstRoot);
  console.log(`  Destructure BST: first=${first}, second=${second}, rest=[${rest}]`);

  const spreadArray = [...new ArrayIterator([10, 20, 30])];
  console.log(`  Spread ArrayIterator: ${JSON.stringify(spreadArray)}`);

  // ── Step 7: AggregateStats — single-pass stats over every collection ────────

  console.log('\n[Step 7] aggregateStats() — single-pass over any Iterable<number>');

  const stats = aggregateStats(new InOrderIterator(bstRoot));
  console.log(`  BST stats: sum=${stats.sum}, max=${stats.max}, count=${stats.count}`);

  // ── Step 8: Adding a new collection — zero changes to any consumer ──────────

  console.log('\n[Step 8] UniqueSet — new collection type, zero changes to consumers');

  const uniqueSet = new UniqueSet<number>();
  numbers.forEach(n => uniqueSet.add(n)); // duplicates filtered automatically

  process.stdout.write(`  UniqueSet (${uniqueSet.size} unique values): `);
  for (const n of uniqueSet) {
    process.stdout.write(`${n} `);
  }
  console.log();

  // The same generic sum() and printAll() work on UniqueSet with zero changes
  console.log(`  sum(UniqueSet): ${sum(uniqueSet)}`);

  const step8Collections: LabeledCollection[] = [
    { label: 'Original array',    items: new ArrayIterator(numbers) },
    { label: 'UniqueSet',         items: uniqueSet },
  ];
  printAll(step8Collections);

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('  The for...of loop, sum(), max(), count(), and the lazy');
  console.log('  pipeline all work on every collection — including the new');
  console.log('  UniqueSet added in Step 8 — with ZERO code changes.');
  console.log('═══════════════════════════════════════════════════════════');
}

main();
