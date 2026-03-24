import { describe, it, expect } from 'vitest';
import {
  ArrayIterator,
  LinkedList,
  LinkedListIterator,
  TreeNode,
  InOrderIterator,
  ReverseIterator,
  arrayGenerator,
  inOrderTraversal,
  preOrderTraversal,
  linkedListGenerator,
  filterIterator,
  mapIterator,
} from './iterator.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Collect all elements from an iterator into an array. */
function collectAll<T>(iter: Iterable<T>): T[] {
  return [...iter];
}

/** Build a balanced BST:
 *       4
 *      / \
 *     2   6
 *    / \ / \
 *   1  3 5  7
 */
function buildBST(): TreeNode<number> {
  return new TreeNode(
    4,
    new TreeNode(2, new TreeNode(1), new TreeNode(3)),
    new TreeNode(6, new TreeNode(5), new TreeNode(7)),
  );
}

// ─── Test 1: ArrayIterator ────────────────────────────────────────────────────

describe('Iterator: ArrayIterator — sequential access hiding array internals', () => {
  it('iterates over all elements in order via for...of', () => {
    const iter = new ArrayIterator([10, 20, 30]);
    expect(collectAll(iter)).toEqual([10, 20, 30]);
  });

  it('hasNext returns true while elements remain, false after exhaustion', () => {
    const iter = new ArrayIterator([1, 2]);
    expect(iter.hasNext()).toBe(true);
    iter.next();
    expect(iter.hasNext()).toBe(true);
    iter.next();
    expect(iter.hasNext()).toBe(false);
  });

  it('next() returns done:true after exhaustion', () => {
    const iter = new ArrayIterator([42]);
    iter.next();
    const result = iter.next();
    expect(result.done).toBe(true);
  });

  it('iterates an empty array without throwing', () => {
    const iter = new ArrayIterator<number>([]);
    expect(collectAll(iter)).toEqual([]);
    expect(iter.hasNext()).toBe(false);
  });

  it('works with spread operator via Symbol.iterator', () => {
    const iter = new ArrayIterator(['a', 'b', 'c']);
    expect([...iter]).toEqual(['a', 'b', 'c']);
  });

  it('works with destructuring assignment via Symbol.iterator', () => {
    const iter = new ArrayIterator([1, 2, 3]);
    const [first, second] = iter;
    expect(first).toBe(1);
    expect(second).toBe(2);
  });
});

// ─── Test 2: LinkedList + LinkedListIterator ──────────────────────────────────

describe('Iterator: LinkedList — client code never touches node internals', () => {
  it('for...of on LinkedList yields elements in insertion order', () => {
    const list = new LinkedList<number>();
    [10, 20, 30, 40].forEach(v => list.append(v));
    expect(collectAll(list)).toEqual([10, 20, 30, 40]);
  });

  it('LinkedListIterator hasNext works correctly', () => {
    const list = new LinkedList<string>();
    list.append('hello');
    const iter = list.createIterator();
    expect(iter.hasNext()).toBe(true);
    iter.next();
    expect(iter.hasNext()).toBe(false);
  });

  it('empty LinkedList iterates to empty array', () => {
    const list = new LinkedList<number>();
    expect(collectAll(list)).toEqual([]);
  });

  it('createIterator() returns an iterator independent of the list', () => {
    const list = new LinkedList<number>();
    [1, 2, 3].forEach(v => list.append(v));
    const iter1 = list.createIterator();
    const iter2 = list.createIterator();
    // Two independent iterators on the same list
    iter1.next();
    expect(iter1.next().value).toBe(2); // iter1 is at index 1
    expect(iter2.next().value).toBe(1); // iter2 still at start
  });

  it('LinkedList size tracks appended elements', () => {
    const list = new LinkedList<string>();
    expect(list.size).toBe(0);
    list.append('a');
    list.append('b');
    expect(list.size).toBe(2);
  });

  it('spread works on LinkedList via Symbol.iterator', () => {
    const list = new LinkedList<number>();
    [5, 10, 15].forEach(v => list.append(v));
    expect([...list]).toEqual([5, 10, 15]);
  });
});

// ─── Test 3: InOrderIterator (Binary Tree) ─────────────────────────────────────

describe('Iterator: InOrderIterator — tree traversal without exposing structure', () => {
  it('traverses a balanced BST in sorted (in-order) sequence', () => {
    const iter = new InOrderIterator(buildBST());
    expect(collectAll(iter)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('hasNext returns false immediately on null root (empty tree)', () => {
    const iter = new InOrderIterator<number>(null);
    expect(iter.hasNext()).toBe(false);
    expect(iter.next().done).toBe(true);
  });

  it('single node tree yields exactly one element', () => {
    const iter = new InOrderIterator(new TreeNode(42));
    expect(collectAll(iter)).toEqual([42]);
  });

  it('left-skewed tree (linked-list shaped) yields in order', () => {
    const tree = new TreeNode(3, new TreeNode(2, new TreeNode(1)));
    const iter = new InOrderIterator(tree);
    expect(collectAll(iter)).toEqual([1, 2, 3]);
  });

  it('right-skewed tree yields in order', () => {
    const tree = new TreeNode(1, null, new TreeNode(2, null, new TreeNode(3)));
    const iter = new InOrderIterator(tree);
    expect(collectAll(iter)).toEqual([1, 2, 3]);
  });

  it('for...of, spread, and collectAll all produce the same result', () => {
    const root = buildBST();
    const expected = [1, 2, 3, 4, 5, 6, 7];

    // for...of
    const forOf: number[] = [];
    for (const n of new InOrderIterator(root)) forOf.push(n);

    // spread
    const spread = [...new InOrderIterator(root)];

    expect(forOf).toEqual(expected);
    expect(spread).toEqual(expected);
  });

  it('ReverseIterator wrapping InOrderIterator yields descending BST values', () => {
    const reversed = new ReverseIterator(new InOrderIterator(buildBST()));
    expect(collectAll(reversed)).toEqual([7, 6, 5, 4, 3, 2, 1]);
  });
});

// ─── Test 4: ReverseIterator — Decorator ──────────────────────────────────────

describe('Iterator: ReverseIterator — decorator that reverses any Iterator', () => {
  it('reverses an ArrayIterator', () => {
    const reversed = new ReverseIterator(new ArrayIterator([1, 2, 3, 4, 5]));
    expect(collectAll(reversed)).toEqual([5, 4, 3, 2, 1]);
  });

  it('reverses a LinkedListIterator', () => {
    const list = new LinkedList<string>();
    ['a', 'b', 'c'].forEach(v => list.append(v));
    const reversed = new ReverseIterator(list.createIterator());
    expect(collectAll(reversed)).toEqual(['c', 'b', 'a']);
  });

  it('reversing an empty iterator yields empty result', () => {
    const reversed = new ReverseIterator(new ArrayIterator<number>([]));
    expect(collectAll(reversed)).toEqual([]);
    expect(reversed.hasNext()).toBe(false);
  });

  it('reversing a single-element iterator yields that element', () => {
    const reversed = new ReverseIterator(new ArrayIterator([99]));
    expect(collectAll(reversed)).toEqual([99]);
  });

  it('double-reversing restores original order', () => {
    const original = new ArrayIterator([1, 2, 3]);
    const reversed = new ReverseIterator(original);
    const doubleReversed = new ReverseIterator(reversed);
    expect(collectAll(doubleReversed)).toEqual([1, 2, 3]);
  });
});

// ─── Test 5: Functional / Generator Iterators ─────────────────────────────────

describe('Iterator: generator functions — functional variant of the pattern', () => {
  it('arrayGenerator yields all elements in order', () => {
    expect([...arrayGenerator([1, 2, 3])]).toEqual([1, 2, 3]);
  });

  it('inOrderTraversal generator yields BST values in sorted order', () => {
    expect([...inOrderTraversal(buildBST())]).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('inOrderTraversal on null root yields nothing', () => {
    expect([...inOrderTraversal(null)]).toEqual([]);
  });

  it('preOrderTraversal generator yields root-left-right order', () => {
    expect([...preOrderTraversal(buildBST())]).toEqual([4, 2, 1, 3, 6, 5, 7]);
  });

  it('linkedListGenerator yields all LinkedList elements', () => {
    const list = new LinkedList<number>();
    [10, 20, 30].forEach(v => list.append(v));
    expect([...linkedListGenerator(list)]).toEqual([10, 20, 30]);
  });

  it('filterIterator lazily filters elements from an iterable', () => {
    const evens = filterIterator(new ArrayIterator([1, 2, 3, 4, 5, 6]), n => n % 2 === 0);
    expect([...evens]).toEqual([2, 4, 6]);
  });

  it('mapIterator lazily transforms elements', () => {
    const doubled = mapIterator(new ArrayIterator([1, 2, 3]), n => n * 2);
    expect([...doubled]).toEqual([2, 4, 6]);
  });

  it('filterIterator + mapIterator compose into a lazy pipeline', () => {
    const result = [
      ...mapIterator(
        filterIterator(new ArrayIterator([1, 2, 3, 4, 5]), n => n % 2 !== 0),
        n => n * 10,
      ),
    ];
    expect(result).toEqual([10, 30, 50]);
  });

  it('inOrderTraversal works with for...of just like a class-based iterator', () => {
    const values: number[] = [];
    for (const n of inOrderTraversal(buildBST())) {
      values.push(n);
    }
    expect(values).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

// ─── Test 6: Uniform Traversal — Same Loop, Different Collections ─────────────

describe('Iterator: uniform traversal — same for...of loop across all collection types', () => {
  it('ArrayIterator, LinkedList, and InOrderIterator all expose same values via for...of', () => {
    const values = [1, 2, 3];

    // Build all three collection types with the same values
    const arrayIter = new ArrayIterator(values);

    const list = new LinkedList<number>();
    values.forEach(v => list.append(v));

    const root = new TreeNode(2, new TreeNode(1), new TreeNode(3));
    const treeIter = new InOrderIterator(root);

    // The exact same loop pattern works for all three
    const fromArray = collectAll(arrayIter);
    const fromList = collectAll(list);
    const fromTree = collectAll(treeIter);

    expect(fromArray).toEqual(values);
    expect(fromList).toEqual(values);
    expect(fromTree).toEqual(values);
  });

  it('a single function that sums any iterable works on all collection types', () => {
    function sum(source: Iterable<number>): number {
      let total = 0;
      for (const n of source) total += n;
      return total;
    }

    const list = new LinkedList<number>();
    [1, 2, 3, 4, 5].forEach(v => list.append(v));

    const root = new TreeNode(3, new TreeNode(2, new TreeNode(1)), new TreeNode(5, new TreeNode(4)));

    expect(sum(new ArrayIterator([1, 2, 3, 4, 5]))).toBe(15);
    expect(sum(list)).toBe(15);
    expect(sum(new InOrderIterator(root))).toBe(15);
    expect(sum(inOrderTraversal(root))).toBe(15);
  });
});
