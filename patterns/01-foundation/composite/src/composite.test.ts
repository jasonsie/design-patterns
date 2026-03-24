import { describe, it, expect } from 'vitest';
import {
  File,
  Directory,
  FileExplorer,
  fsGetSize,
  fsRenderTree,
  addChild,
  type FileSystemEntry,
  type FsNode,
  type FsDir,
  type FsFile,
} from './composite.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function buildTestTree(): Directory {
  //  root/
  //    src/
  //      index.ts          (1000 B)
  //      components/
  //        Button.tsx      (2000 B)
  //        Modal.tsx       (3000 B)
  //    package.json        (500 B)
  //    README.md           (200 B)
  //  Total: 6700 B

  const root = new Directory('root');
  const src = new Directory('src');
  const components = new Directory('components');

  components.add(new File('Button.tsx', 2000));
  components.add(new File('Modal.tsx', 3000));

  src.add(new File('index.ts', 1000));
  src.add(components);

  root.add(src);
  root.add(new File('package.json', 500));
  root.add(new File('README.md', 200));

  return root;
}

// ─── Test 1: Recursive getSize ────────────────────────────────────────────────

describe('Composite: recursive getSize()', () => {
  it('File.getSize() returns its own size', () => {
    const file = new File('index.ts', 1024);
    expect(file.getSize()).toBe(1024);
  });

  it('Directory.getSize() sums direct children', () => {
    const dir = new Directory('src');
    dir.add(new File('a.ts', 100));
    dir.add(new File('b.ts', 200));
    expect(dir.getSize()).toBe(300);
  });

  it('Directory.getSize() recurses into nested directories', () => {
    const root = buildTestTree();
    // root = 1000 + 2000 + 3000 + 500 + 200 = 6700
    expect(root.getSize()).toBe(6700);
  });

  it('empty Directory.getSize() returns 0', () => {
    const dir = new Directory('empty');
    expect(dir.getSize()).toBe(0);
  });

  it('deeply nested tree: 3 levels deep', () => {
    const level3 = new Directory('deep');
    level3.add(new File('secret.txt', 99));

    const level2 = new Directory('mid');
    level2.add(level3);
    level2.add(new File('notes.txt', 1));

    const level1 = new Directory('top');
    level1.add(level2);

    expect(level1.getSize()).toBe(100); // 99 + 1
  });
});

// ─── Test 2: Uniform Treatment — Client uses Component interface ──────────────

describe('Composite: uniform treatment via FileSystemEntry interface', () => {
  it('FileExplorer.getTotalSize() works on a single File', () => {
    const singleFile: FileSystemEntry = new File('solo.ts', 512);
    const explorer = new FileExplorer(singleFile);
    expect(explorer.getTotalSize()).toBe(512);
  });

  it('FileExplorer.getTotalSize() works on a Directory tree', () => {
    const root = buildTestTree();
    const explorer = new FileExplorer(root);
    expect(explorer.getTotalSize()).toBe(6700);
  });

  it('FileExplorer.find() searches leaves and composites uniformly', () => {
    const root = buildTestTree();
    const explorer = new FileExplorer(root);

    // Find files with ".ts" in their name
    const tsFiles = explorer.find('.ts');
    const tsNames = tsFiles.map(f => f.name).sort();
    expect(tsNames).toContain('index.ts');
    expect(tsNames).toContain('Button.tsx');
    expect(tsNames).toContain('Modal.tsx');
  });

  it('FileExplorer.find() returns directory entries too', () => {
    const root = buildTestTree();
    const explorer = new FileExplorer(root);

    const results = explorer.find('components');
    expect(results).toHaveLength(1);
    expect(results[0].kind).toBe('directory');
    expect(results[0].name).toBe('components');
  });

  it('FileExplorer.find() returns empty array when nothing matches', () => {
    const root = buildTestTree();
    const explorer = new FileExplorer(root);
    expect(explorer.find('nonexistent')).toHaveLength(0);
  });
});

// ─── Test 3: Composite Tree Building ─────────────────────────────────────────

describe('Composite: tree building — add and remove', () => {
  it('Directory.add() increases child count', () => {
    const dir = new Directory('src');
    expect(dir.getChildren()).toHaveLength(0);

    dir.add(new File('a.ts', 100));
    expect(dir.getChildren()).toHaveLength(1);

    dir.add(new File('b.ts', 200));
    expect(dir.getChildren()).toHaveLength(2);
  });

  it('Directory.remove() decreases child count', () => {
    const dir = new Directory('src');
    dir.add(new File('a.ts', 100));
    dir.add(new File('b.ts', 200));

    dir.remove('a.ts');
    expect(dir.getChildren()).toHaveLength(1);
    expect(dir.getChildren()[0].name).toBe('b.ts');
  });

  it('Directory.remove() throws when child not found', () => {
    const dir = new Directory('src');
    expect(() => dir.remove('nonexistent.ts')).toThrow('Child not found');
  });

  it('Directory.getChildren() returns a defensive copy', () => {
    const dir = new Directory('src');
    dir.add(new File('a.ts', 100));

    const children = dir.getChildren();
    // Modifying the returned array should not affect the directory
    (children as FileSystemEntry[]).push(new File('injected.ts', 1));
    expect(dir.getChildren()).toHaveLength(1);
  });

  it('removing a subtree reduces the total size', () => {
    const root = buildTestTree(); // total = 6700
    root.remove('src'); // src was 1000+2000+3000=6000
    // remaining: package.json(500) + README.md(200) = 700
    expect(root.getSize()).toBe(700);
  });
});

// ─── Test 4: Transparency — Leaf stubs throw on child ops ─────────────────────

describe('Composite: transparency trade-off — Leaf stubs throw', () => {
  it('File.add() throws NotSupportedError', () => {
    const file = new File('index.ts', 100);
    expect(() => file.add(new File('other.ts', 50))).toThrow(
      'Cannot add children to a File',
    );
  });

  it('File.remove() throws NotSupportedError', () => {
    const file = new File('index.ts', 100);
    expect(() => file.remove('other.ts')).toThrow(
      'Cannot remove children from a File',
    );
  });

  it('File.getChildren() returns empty array (no error)', () => {
    const file = new File('index.ts', 100);
    expect(file.getChildren()).toEqual([]);
  });

  it('File.kind discriminant is "file"', () => {
    const file = new File('test.ts', 100);
    expect(file.kind).toBe('file');
  });

  it('Directory.kind discriminant is "directory"', () => {
    const dir = new Directory('src');
    expect(dir.kind).toBe('directory');
  });
});

// ─── Test 5: Extensibility — new node type works without modifying FileExplorer ─

describe('Composite: extensibility — new node type integrates without core changes', () => {
  /**
   * SymLink is a NEW node type — a symbolic link pointing to another entry.
   * It was not in the original design.
   * We verify it integrates with FileExplorer without any changes to FileExplorer.
   *
   * This demonstrates the Open/Closed Principle for Composite:
   * new node types (new Leaf variants) are addable without modifying clients.
   */
  class SymLink implements FileSystemEntry {
    readonly kind = 'file' as const; // treated as leaf for traversal

    constructor(
      readonly name: string,
      private readonly target: FileSystemEntry,
    ) {}

    getSize(): number {
      // Symlinks report the size of their target
      return this.target.getSize();
    }

    renderTree(depth: number): string {
      const indent = '  '.repeat(depth);
      return `${indent}🔗 ${this.name} -> ${this.target.name} (${this.target.getSize()} B)`;
    }

    add(_entry: FileSystemEntry): void {
      throw new Error(`Cannot add children to a SymLink: "${this.name}"`);
    }

    remove(_name: string): void {
      throw new Error(`Cannot remove children from a SymLink: "${this.name}"`);
    }

    getChildren(): readonly FileSystemEntry[] {
      return [];
    }
  }

  it('SymLink integrates with FileExplorer without modifying FileExplorer', () => {
    const original = new File('app.ts', 4096);
    const link = new SymLink('app-link.ts', original);

    const dir = new Directory('src');
    dir.add(original);
    dir.add(link);

    // FileExplorer never changed — it works with the interface
    const explorer = new FileExplorer(dir);
    // Size: original(4096) + symlink-pointing-to-original(4096) = 8192
    expect(explorer.getTotalSize()).toBe(8192);
  });

  it('SymLink appears in find() results just like any other node', () => {
    const original = new File('app.ts', 4096);
    const link = new SymLink('app-link.ts', original);

    const dir = new Directory('src');
    dir.add(original);
    dir.add(link);

    const explorer = new FileExplorer(dir);
    const results = explorer.find('app');
    expect(results.map(r => r.name).sort()).toEqual(['app-link.ts', 'app.ts']);
  });
});

// ─── Test 6: Functional Variant — Discriminated Union (Safe design) ───────────

describe('Composite: functional variant — discriminated union (safe design)', () => {
  it('fsGetSize() on FsFile returns its size', () => {
    const file: FsFile = { kind: 'file', name: 'index.ts', sizeBytes: 1024 };
    expect(fsGetSize(file)).toBe(1024);
  });

  it('fsGetSize() on FsDir sums children recursively', () => {
    const root: FsDir = {
      kind: 'dir',
      name: 'root',
      children: [
        { kind: 'file', name: 'a.ts', sizeBytes: 100 },
        {
          kind: 'dir',
          name: 'sub',
          children: [
            { kind: 'file', name: 'b.ts', sizeBytes: 200 },
            { kind: 'file', name: 'c.ts', sizeBytes: 300 },
          ],
        },
      ],
    };
    expect(fsGetSize(root)).toBe(600);
  });

  it('addChild() returns a new FsDir with the child added (immutable)', () => {
    const dir: FsDir = { kind: 'dir', name: 'src', children: [] };
    const newFile: FsFile = { kind: 'file', name: 'index.ts', sizeBytes: 512 };

    const updated = addChild(dir, newFile);
    expect(updated.children).toHaveLength(1);
    // Original is unchanged (immutable)
    expect(dir.children).toHaveLength(0);
  });

  it('fsRenderTree() renders a nested tree as a string', () => {
    const tree: FsNode = {
      kind: 'dir',
      name: 'dist',
      children: [
        { kind: 'file', name: 'index.js', sizeBytes: 1024 },
        { kind: 'file', name: 'index.d.ts', sizeBytes: 512 },
      ],
    };

    const rendered = fsRenderTree(tree);
    expect(rendered).toContain('dist/');
    expect(rendered).toContain('index.js');
    expect(rendered).toContain('index.d.ts');
  });

  it('safe design: FsFile cannot call addChild (TypeScript compile-time)', () => {
    // This test documents the compile-time safety of the discriminated union.
    // The following would NOT compile in TypeScript:
    //   addChild(someFile, anotherFile) ← TypeScript error: FsFile is not FsDir
    //
    // Instead, you must narrow first:
    const node: FsNode = { kind: 'dir', name: 'src', children: [] };
    if (node.kind === 'dir') {
      const updated = addChild(node, { kind: 'file', name: 'a.ts', sizeBytes: 1 });
      expect(updated.children).toHaveLength(1);
    }
  });
});
