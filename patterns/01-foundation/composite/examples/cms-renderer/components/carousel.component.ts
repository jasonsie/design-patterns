// Concrete Leaf: renders a hero carousel / slide show

import type { PageComponent, ComponentMetadata, RenderContext, CarouselProps } from '../types/index.js';

/**
 * Carousel — Leaf component.
 *
 * Renders a slide carousel with optional auto-play. Each slide contains
 * an image, a title, and an optional CTA button.
 * Has no children — it owns its slides as plain data, not as PageComponent nodes.
 *
 * Base case in tree traversal — LayoutContainer delegates here and stops.
 */
export class Carousel implements PageComponent {
  readonly metadata: ComponentMetadata;

  constructor(
    metadata: ComponentMetadata,
    private readonly props: CarouselProps,
  ) {
    this.metadata = metadata;
  }

  render(ctx: RenderContext): string {
    const indent = '  '.repeat(ctx.depth);
    const childIndent = '  '.repeat(ctx.depth + 1);
    const slideIndent = '  '.repeat(ctx.depth + 2);
    const themeClass = ctx.theme === 'dark' ? 'theme-dark' : 'theme-light';
    const autoPlay = this.props.autoPlay ?? false;
    const interval = this.props.interval ?? 5000;

    const slideLines = this.props.slides
      .map((slide) => {
        const cta = slide.ctaLabel
          ? `\n${slideIndent}  <a href="${slide.ctaHref ?? '#'}" class="carousel-cta">${slide.ctaLabel}</a>`
          : '';
        return [
          `${childIndent}<div class="carousel-slide" data-slide-id="${slide.id}">`,
          `${slideIndent}<img src="${slide.imageUrl}" alt="${slide.title}" />`,
          `${slideIndent}<h2 class="carousel-title">${slide.title}</h2>${cta}`,
          `${childIndent}</div>`,
        ].join('\n');
      })
      .join('\n');

    return [
      `${indent}<div`,
      `${childIndent}class="carousel ${themeClass}"`,
      `${childIndent}data-id="${this.metadata.id}"`,
      `${childIndent}data-auto-play="${autoPlay}"`,
      `${childIndent}data-interval="${interval}"`,
      `${indent}>`,
      slideLines,
      `${indent}</div>`,
    ].join('\n');
  }

  // Leaf: no children (slides are internal data, not PageComponent nodes)
  getChildren(): readonly PageComponent[] {
    return [];
  }
}
