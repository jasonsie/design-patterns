// Concrete Leaf: renders inline text content — h1/h2/h3/p/caption variants

import type { PageComponent, ComponentMetadata, RenderContext, TextBlockProps } from '../types/index.js';

/**
 * TextBlock — Leaf component.
 *
 * Represents a single text node in the page tree: headings, body paragraphs,
 * or captions. Has no children. render() produces a single HTML tag string.
 *
 * This is a base-case node — when LayoutContainer.render() delegates to a
 * TextBlock child, the recursion stops here.
 */
export class TextBlock implements PageComponent {
  readonly metadata: ComponentMetadata;

  constructor(
    metadata: ComponentMetadata,
    private readonly props: TextBlockProps,
  ) {
    this.metadata = metadata;
  }

  render(ctx: RenderContext): string {
    const indent = '  '.repeat(ctx.depth);
    const tag = this.props.variant;
    const themeClass = ctx.theme === 'dark' ? 'theme-dark' : 'theme-light';
    const extraClass = this.props.className ? ` ${this.props.className}` : '';
    const classes = `${themeClass} text-${tag}${extraClass}`;

    return `${indent}<${tag} class="${classes}" data-id="${this.metadata.id}">${this.props.content}</${tag}>`;
  }

  // Leaf: no children
  getChildren(): readonly PageComponent[] {
    return [];
  }
}
