import type {
  PageComponent,
  RenderContext,
  RenderResult,
} from '../types/index.js';
import { countNodes, countLeafNodes, maxDepth } from '../utils/index.js';

/**
 * PageRendererService — the Client.
 *
 * Traverses the PageComponent tree and produces rendered output.
 * Works ONLY against the PageComponent interface.
 * Never imports TextBlock, ImageGrid, Carousel, or LayoutContainer directly.
 * Cannot tell whether a node is a leaf or a composite — and never needs to.
 *
 * This is the core Composite promise: clients treat part (Leaf) and
 * whole (LayoutContainer) identically through a single interface.
 *
 * Entry point: render(root, ctx) — delegates to root.render(ctx).
 * The tree traverses itself through recursive delegation.
 */
export class PageRendererService {
  /**
   * Render the full page tree starting at `root`.
   *
   * Calls root.render(ctx). If root is a LayoutContainer it will recurse
   * into its children automatically. If root is a Leaf it returns immediately.
   * PageRendererService does not manage the recursion — the tree does.
   *
   * @param root  The root PageComponent (may be any node type)
   * @param ctx   RenderContext passed unchanged to every node in the tree
   * @returns     RenderResult with HTML output and diagnostic statistics
   */
  render(root: PageComponent, ctx: RenderContext): RenderResult {
    const html = root.render(ctx);
    const nodeCount = countNodes(root);
    const leafCount = countLeafNodes(root);
    const depth = maxDepth(root);

    return { html, nodeCount, leafCount, maxDepth: depth };
  }

  /**
   * Render with a dark theme override.
   * Demonstrates runtime context swapping — same tree, different output.
   */
  renderDark(root: PageComponent, ctx: RenderContext): RenderResult {
    return this.render(root, { ...ctx, theme: 'dark' });
  }

  /**
   * Render for a specific viewport.
   * Leaf components (e.g., ImageGrid) use ctx.viewport to adjust layouts.
   */
  renderForViewport(
    root: PageComponent,
    ctx: RenderContext,
    viewport: RenderContext['viewport'],
  ): RenderResult {
    return this.render(root, { ...ctx, viewport });
  }
}
