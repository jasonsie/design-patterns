/**
 * Composite Pattern — File System Domain
 *
 * Intent (GoF): Compose objects into tree structures to represent part-whole
 * hierarchies. Composite lets clients treat individual objects and compositions
 * of objects uniformly.
 *
 * Participants:
 *   - FileSystemEntry  : the Component interface (uniform interface for leaf + composite)
 *   - File             : Leaf — a single file with no children
 *   - Directory        : Composite — a node that holds child FileSystemEntries
 *   - FileExplorer     : Client — traverses the tree via the Component interface
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TRANSPARENCY vs SAFETY TRADE-OFF (GoF §7.3.1)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * GoF identifies two ways to declare add/remove child operations:
 *
 *   TRANSPARENT design: Component declares add/remove/getChildren.
 *     + Client code is fully uniform — it never type-checks.
 *     - Leaf must implement (or stub) child operations that make no sense for it.
 *     - Type safety is weakened: calling file.add(child) compiles but fails at runtime.
 *
 *   SAFE design: Only Composite declares add/remove/getChildren.
 *     + Leaf interface is clean — no meaningless methods.
 *     + Compile-time safety: you cannot call file.add(...) without a cast.
 *     - Client must type-check (or use a discriminated union) to modify the tree.
 *
 * GoF says: "This is a fundamental trade-off in the Composite pattern."
 *
 * Modern TypeScript resolves this elegantly with discriminated unions:
 * we can use the SAFE approach for tree-building while still achieving
 * uniform traversal for read operations.
 *
 * See the TypeScript variant below for the discriminated union approach.
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

export type FileSize = number; // bytes

// ─── Component interface (TRANSPARENT design) ─────────────────────────────────

/**
 * FileSystemEntry — the Component.
 *
 * TRANSPARENT DESIGN: declares all operations, including child management.
 * Leaf implementations (File) must stub add/remove — they throw at runtime.
 *
 * Benefit: Client code is fully uniform. No downcasting needed anywhere.
 * Cost: Leaf has semantically meaningless add() / remove() operations.
 */
export interface FileSystemEntry {
  /** Name of this node (file or directory) */
  readonly name: string;

  /**
   * Primary "business operation" — recursively computes total size.
   * Both Leaf and Composite implement this uniformly.
   */
  getSize(): FileSize;

  /**
   * Render this entry as a tree string at the given depth.
   * Composite calls renderTree() on each child (recursive).
   */
  renderTree(depth: number): string;

  // ── Child management (TRANSPARENT: declared here, not just on Composite) ──

  /**
   * Add a child entry.
   * File throws NotSupportedError — child ops are meaningless on leaves.
   * Directory actually adds the child to its internal list.
   */
  add(entry: FileSystemEntry): void;

  /**
   * Remove a child entry by name.
   */
  remove(name: string): void;

  /**
   * Return all direct children.
   */
  getChildren(): readonly FileSystemEntry[];

  /** Discriminant: lets TypeScript narrow type without casting */
  readonly kind: 'file' | 'directory';
}

// ─── Leaf: File ───────────────────────────────────────────────────────────────

/**
 * File — the Leaf.
 *
 * A file has no children. It is the terminal node of the tree.
 * Its getSize() simply returns its own byte count.
 *
 * In the TRANSPARENT design, File must implement add/remove/getChildren
 * even though they make no sense. We throw with a clear error message.
 * This is the cost GoF identifies for the transparent approach.
 */
export class File implements FileSystemEntry {
  readonly kind = 'file' as const;

  constructor(
    readonly name: string,
    private readonly sizeBytes: FileSize,
  ) {}

  getSize(): FileSize {
    return this.sizeBytes;
  }

  renderTree(depth: number): string {
    const indent = '  '.repeat(depth);
    const sizeStr = formatSize(this.sizeBytes);
    return `${indent}📄 ${this.name} (${sizeStr})`;
  }

  // Leaf stubs — transparent design forces us to implement these
  add(_entry: FileSystemEntry): void {
    throw new Error(`Cannot add children to a File: "${this.name}"`);
  }

  remove(_name: string): void {
    throw new Error(`Cannot remove children from a File: "${this.name}"`);
  }

  getChildren(): readonly FileSystemEntry[] {
    return []; // leaf has no children
  }
}

// ─── Composite: Directory ─────────────────────────────────────────────────────

/**
 * Directory — the Composite.
 *
 * A directory holds child FileSystemEntry objects (files OR other directories).
 * Its getSize() recursively sums the sizes of all children — this is the
 * key recursive operation that GoF highlights.
 *
 * The depth of nesting is unlimited: a directory can contain directories
 * which contain directories, and getSize() still computes correctly via
 * recursive delegation to each child's getSize().
 */
export class Directory implements FileSystemEntry {
  readonly kind = 'directory' as const;
  private readonly children: FileSystemEntry[] = [];

  constructor(readonly name: string) {}

  /**
   * RECURSIVE: delegates to each child's getSize().
   * A child may be a File (base case) or another Directory (recursive case).
   * The client calling getSize() on the root sees the total of the entire tree.
   */
  getSize(): FileSize {
    return this.children.reduce((total, child) => total + child.getSize(), 0);
  }

  renderTree(depth: number): string {
    const indent = '  '.repeat(depth);
    const totalSize = formatSize(this.getSize());
    const header = `${indent}📁 ${this.name}/ (${totalSize})`;

    const childLines = this.children
      .map(child => child.renderTree(depth + 1))
      .join('\n');

    return childLines ? `${header}\n${childLines}` : header;
  }

  add(entry: FileSystemEntry): void {
    this.children.push(entry);
  }

  remove(name: string): void {
    const index = this.children.findIndex(c => c.name === name);
    if (index === -1) {
      throw new Error(`Child not found: "${name}" in directory "${this.name}"`);
    }
    this.children.splice(index, 1);
  }

  getChildren(): readonly FileSystemEntry[] {
    return [...this.children];
  }

  /** Count total number of nodes in subtree (files + directories) */
  getNodeCount(): number {
    return this.children.reduce((count, child) => {
      if (child.kind === 'directory') {
        return count + 1 + (child as Directory).getNodeCount();
      }
      return count + 1;
    }, 0);
  }
}

// ─── Client ───────────────────────────────────────────────────────────────────

/**
 * FileExplorer — the Client.
 *
 * Works ONLY with the FileSystemEntry interface.
 * It never imports File or Directory directly.
 * It cannot tell whether it's working with a leaf or composite —
 * and it doesn't need to.
 *
 * This is the core promise of the Composite pattern: uniform treatment.
 */
export class FileExplorer {
  constructor(private readonly root: FileSystemEntry) {}

  displayTree(): void {
    console.log(this.root.renderTree(0));
  }

  getTotalSize(): FileSize {
    return this.root.getSize(); // works whether root is File or Directory
  }

  /**
   * Search for entries by name, recursively.
   * Note: works uniformly on both leaf and composite nodes.
   */
  find(name: string): FileSystemEntry[] {
    return this.findIn(this.root, name);
  }

  private findIn(entry: FileSystemEntry, name: string): FileSystemEntry[] {
    const results: FileSystemEntry[] = [];
    if (entry.name.includes(name)) {
      results.push(entry);
    }
    for (const child of entry.getChildren()) {
      results.push(...this.findIn(child, name));
    }
    return results;
  }
}

// ─── TypeScript Variant: Discriminated Union (SAFE design) ──────────────────

/**
 * SAFE DESIGN with TypeScript discriminated unions.
 *
 * Instead of putting add/remove on the Component interface (transparent),
 * we use a discriminated union so the compiler enforces the distinction.
 *
 * Trade-off:
 *   - add/remove operations require narrowing: if (node.kind === 'dir') node.add(...)
 *   - Read operations (getSize, render) remain uniform via the union type
 *
 * This is the SAFE approach GoF describes, expressed idiomatically in TypeScript.
 * It gives compile-time safety that was impossible in C++.
 */

export type FsNode = FsFile | FsDir;

export interface FsFile {
  readonly kind: 'file';
  readonly name: string;
  readonly sizeBytes: number;
}

export interface FsDir {
  readonly kind: 'dir';
  readonly name: string;
  readonly children: FsNode[];
}

/**
 * Uniform recursive operation — works on both FsFile and FsDir.
 * No class hierarchy needed. Just data + functions.
 */
export function fsGetSize(node: FsNode): number {
  if (node.kind === 'file') {
    return node.sizeBytes; // base case
  }
  // recursive case: sum children
  return node.children.reduce((sum, child) => sum + fsGetSize(child), 0);
}

export function fsRenderTree(node: FsNode, depth = 0): string {
  const indent = '  '.repeat(depth);
  if (node.kind === 'file') {
    return `${indent}📄 ${node.name} (${formatSize(node.sizeBytes)})`;
  }
  const totalSize = formatSize(fsGetSize(node));
  const header = `${indent}📁 ${node.name}/ (${totalSize})`;
  const childLines = node.children
    .map(c => fsRenderTree(c, depth + 1))
    .join('\n');
  return childLines ? `${header}\n${childLines}` : header;
}

/**
 * SAFE: add is only callable when you've narrowed to FsDir.
 * TypeScript prevents: addChild(myFile, newChild) — compile error.
 */
export function addChild(dir: FsDir, child: FsNode): FsDir {
  return { ...dir, children: [...dir.children, child] };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

function demo(): void {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Composite Pattern Demo — File System');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant (Transparent design) ─────────────────────────────────────

  console.log('\n── OOP Variant (Transparent design) ────────────────────');

  const root = new Directory('project');

  const src = new Directory('src');
  src.add(new File('index.ts', 2048));
  src.add(new File('utils.ts', 1024));

  const components = new Directory('components');
  components.add(new File('Button.tsx', 3072));
  components.add(new File('Modal.tsx', 4096));
  src.add(components); // directory inside directory

  const tests = new Directory('tests');
  tests.add(new File('index.test.ts', 5120));
  tests.add(new File('utils.test.ts', 2560));

  root.add(src);
  root.add(tests);
  root.add(new File('package.json', 512));
  root.add(new File('tsconfig.json', 256));

  const explorer = new FileExplorer(root);
  explorer.displayTree();

  console.log(`\nTotal project size: ${explorer.getTotalSize()} bytes`);

  const tsFiles = explorer.find('.ts');
  console.log(`\nFiles containing ".ts": ${tsFiles.map(f => f.name).join(', ')}`);

  // ── Functional Variant (Safe design with discriminated union) ─────────────

  console.log('\n── Functional Variant (Safe discriminated union) ────────');

  const distDir: FsDir = {
    kind: 'dir',
    name: 'dist',
    children: [
      { kind: 'file', name: 'index.js', sizeBytes: 102400 },
      { kind: 'file', name: 'index.d.ts', sizeBytes: 8192 },
    ],
  };

  // TypeScript enforces we can only addChild to a FsDir — compile-time safety
  const distWithMap = addChild(distDir, {
    kind: 'file',
    name: 'index.js.map',
    sizeBytes: 204800,
  });

  console.log(fsRenderTree(distWithMap));
  console.log(`\nTotal dist size: ${fsGetSize(distWithMap)} bytes`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key insight: explorer.getTotalSize() and explorer.find()');
  console.log('  work identically on a single File or a 10-level deep Directory.');
  console.log('  The client never checks: "is this a leaf or composite?"');
  console.log('═══════════════════════════════════════════════════════');
}

demo();
