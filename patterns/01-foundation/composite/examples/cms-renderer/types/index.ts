// ─── CMS Renderer Domain Types ────────────────────────────────────────────────
// Pure type/interface declarations — zero implementation logic.

// ─── Render Context ───────────────────────────────────────────────────────────

/**
 * RenderContext — passed down the tree during traversal.
 *
 * Every component receives the same context, enabling theme-aware rendering,
 * responsive breakpoints, and locale-specific formatting without global state.
 *
 * `depth` tracks nesting level for indentation in the output string.
 */
export interface RenderContext {
  readonly theme: 'light' | 'dark';
  readonly viewport: 'desktop' | 'tablet' | 'mobile';
  readonly locale: string;
  readonly depth: number;
}

// ─── Component Metadata ───────────────────────────────────────────────────────

/**
 * ComponentMetadata — identity information carried by every node in the tree.
 *
 * Kept separate from behavior so serialization, analytics, and debugging
 * utilities can work with metadata without triggering render logic.
 */
export interface ComponentMetadata {
  readonly id: string;
  readonly type: ComponentType;
  readonly label?: string;
}

export type ComponentType =
  | 'text-block'
  | 'image-grid'
  | 'carousel'
  | 'layout-container';

// ─── PageComponent — the Component interface ─────────────────────────────────

/**
 * PageComponent — the Component interface (GoF "Component").
 *
 * Both Leaf components (TextBlock, ImageGrid, Carousel) and the Composite
 * (LayoutContainer) implement this interface.
 *
 * SAFE DESIGN: add()/remove() are NOT declared here — only on LayoutContainer.
 * Read operations (render, getChildren) are uniform; write operations require
 * the concrete LayoutContainer type (tree-building phase only).
 *
 * The `metadata.type` field acts as the discriminant for narrowing.
 */
export interface PageComponent {
  readonly metadata: ComponentMetadata;

  /**
   * Primary operation — renders this node to an output string.
   * Leaf: produces its own HTML/string content.
   * Composite (LayoutContainer): renders each child and composes the results.
   *
   * @param ctx  read-only context passed from parent to all children
   */
  render(ctx: RenderContext): string;

  /**
   * Return direct children of this node.
   * Leaf components return [].
   * LayoutContainer returns its child PageComponent array.
   *
   * Declaring this on PageComponent enables generic tree walkers
   * (collectMetadata, countNodes, findById) to traverse uniformly
   * without knowing about LayoutContainer.
   */
  getChildren(): readonly PageComponent[];
}

// ─── Leaf Component Props ─────────────────────────────────────────────────────

export interface TextBlockProps {
  readonly content: string;
  /** Heading level or paragraph variant */
  readonly variant: 'h1' | 'h2' | 'h3' | 'p' | 'caption';
  readonly className?: string;
}

export interface ImageGridProps {
  readonly images: readonly ImageItem[];
  readonly columns: number;
  readonly gap?: number; // px
}

export interface ImageItem {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
}

export interface CarouselProps {
  readonly slides: readonly CarouselSlide[];
  readonly autoPlay?: boolean;
  readonly interval?: number; // ms
}

export interface CarouselSlide {
  readonly id: string;
  readonly title: string;
  readonly imageUrl: string;
  readonly ctaLabel?: string;
  readonly ctaHref?: string;
}

// ─── Render Output ────────────────────────────────────────────────────────────

/**
 * RenderResult — collected output after traversing the full page tree.
 */
export interface RenderResult {
  readonly html: string;
  readonly nodeCount: number;
  readonly leafCount: number;
  readonly maxDepth: number;
}

/**
 * RenderTree — a diagnostic view of the component tree (for debugging/logging).
 */
export interface RenderTreeNode {
  readonly id: string;
  readonly type: ComponentType;
  readonly label?: string;
  readonly depth: number;
  readonly children: readonly RenderTreeNode[];
}
