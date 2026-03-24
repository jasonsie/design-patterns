// Composite: holds child PageComponent nodes (leaves or other containers)

import type { PageComponent, ComponentMetadata, RenderContext } from '../types/index.js';

/**
 * LayoutContainer — Composite component.
 *
 * The only component type that can hold children. A container can hold:
 *   - Leaf components: TextBlock, ImageGrid, Carousel
 *   - Other LayoutContainers (enabling arbitrary nesting depth)
 *
 * render() delegates to each child's render(), joining the results.
 * This recursive delegation is the Composite pattern's core mechanism:
 * the renderer calls render() on the root container once, and the tree
 * traverses itself top-down through delegation.
 *
 * add()/remove() are declared only here (not on PageComponent).
 * This is the SAFE design GoF describes: tree-building code uses the
 * concrete LayoutContainer type; traversal code uses PageComponent.
 */
export class LayoutContainer implements PageComponent {
  readonly metadata: ComponentMetadata;
  private readonly _children: PageComponent[] = [];

  constructor(
    metadata: ComponentMetadata,
    private readonly layout: 'column' | 'row' | 'grid' = 'column',
  ) {
    this.metadata = metadata;
  }

  /**
   * RECURSIVE render — the Composite pattern's engine.
   *
   * Calls render(childCtx) on each child with an incremented depth.
   * Each child either produces output (Leaf) or recurses again (Composite).
   * The call chain unwinds from leaves upward, automatically at any depth.
   */
  render(ctx: RenderContext): string {
    const indent = '  '.repeat(ctx.depth);
    const childIndent = '  '.repeat(ctx.depth + 1);
    const themeClass = ctx.theme === 'dark' ? 'theme-dark' : 'theme-light';
    const label = this.metadata.label
      ? ` data-label="${this.metadata.label}"`
      : '';

    if (this._children.length === 0) {
      return `${indent}<section class="layout-${this.layout} ${themeClass}" data-id="${this.metadata.id}"${label}></section>`;
    }

    // Pass context with incremented depth to each child
    const childCtx: RenderContext = { ...ctx, depth: ctx.depth + 1 };
    const childrenHtml = this._children
      .map((child) => child.render(childCtx))
      .join('\n');

    return [
      `${indent}<section`,
      `${childIndent}class="layout-${this.layout} ${themeClass}"`,
      `${childIndent}data-id="${this.metadata.id}"${label}`,
      `${indent}>`,
      childrenHtml,
      `${indent}</section>`,
    ].join('\n');
  }

  /**
   * Returns all direct child PageComponent nodes.
   * Enables generic tree utilities (PageRendererService.collectMetadata,
   * buildRenderTree) to walk the tree without knowing about LayoutContainer.
   */
  getChildren(): readonly PageComponent[] {
    return [...this._children];
  }

  /**
   * Add a child component to this container.
   * Returns `this` for fluent chaining: container.add(a).add(b).add(c)
   *
   * NOTE: declared only on LayoutContainer (SAFE design).
   * Tree-building code uses the concrete type; traversal uses PageComponent.
   */
  add(component: PageComponent): this {
    this._children.push(component);
    return this;
  }

  /**
   * Remove a child by its id.
   * Throws if the child is not found (fail-fast for build-time errors).
   */
  remove(id: string): this {
    const idx = this._children.findIndex((c) => c.metadata.id === id);
    if (idx === -1) {
      throw new Error(
        `LayoutContainer "${this.metadata.id}": child "${id}" not found`,
      );
    }
    this._children.splice(idx, 1);
    return this;
  }
}
