// Concrete Leaf: renders a responsive grid of images

import type { PageComponent, ComponentMetadata, RenderContext, ImageGridProps } from '../types/index.js';

/**
 * ImageGrid — Leaf component.
 *
 * Renders a CSS grid of image elements. The grid layout is responsive:
 * the column count adjusts based on viewport in ctx.
 * Has no children. render() produces a <div class="image-grid">...</div> block.
 *
 * Base case in tree traversal — LayoutContainer delegates here and stops.
 */
export class ImageGrid implements PageComponent {
  readonly metadata: ComponentMetadata;

  constructor(
    metadata: ComponentMetadata,
    private readonly props: ImageGridProps,
  ) {
    this.metadata = metadata;
  }

  render(ctx: RenderContext): string {
    const indent = '  '.repeat(ctx.depth);
    const childIndent = '  '.repeat(ctx.depth + 1);
    const themeClass = ctx.theme === 'dark' ? 'theme-dark' : 'theme-light';

    // Responsive columns: fewer on smaller viewports
    const cols = this.responsiveColumns(ctx.viewport);
    const gap = this.props.gap ?? 16;

    const imageLines = this.props.images
      .map(
        (img) =>
          `${childIndent}  <img src="${img.src}" alt="${img.alt}" loading="lazy" />`,
      )
      .join('\n');

    return [
      `${indent}<div`,
      `${childIndent}class="image-grid ${themeClass}"`,
      `${childIndent}data-id="${this.metadata.id}"`,
      `${childIndent}style="grid-template-columns: repeat(${cols}, 1fr); gap: ${gap}px;"`,
      `${indent}>`,
      imageLines,
      `${indent}</div>`,
    ].join('\n');
  }

  // Leaf: no children
  getChildren(): readonly PageComponent[] {
    return [];
  }

  private responsiveColumns(viewport: RenderContext['viewport']): number {
    const requestedCols = this.props.columns;
    if (viewport === 'mobile') return Math.min(requestedCols, 1);
    if (viewport === 'tablet') return Math.min(requestedCols, 2);
    return requestedCols;
  }
}
