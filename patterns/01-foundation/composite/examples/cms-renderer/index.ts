/*
 * Problem: A CMS page is a tree of heterogeneous UI nodes — text blocks,
 * image grids, carousels, and layout containers that can hold other containers.
 * Without a pattern, the renderer must switch on each node type manually:
 *
 *   function renderPage(sections: AnySection[]): string {
 *     return sections.map(section => {
 *       if (section.type === 'text-block') return renderText(section);
 *       if (section.type === 'image-grid') return renderGrid(section);
 *       if (section.type === 'carousel')   return renderCarousel(section);
 *       if (section.type === 'container')  {
 *         return section.children.map(child => {
 *           if (child.type === 'text-block') ... // duplicate switch
 *         }).join('');
 *       }
 *     }).join('');
 *   }
 *
 * Problems:
 *   1. The switch breaks at depth > 1 — you must nest it manually
 *   2. Adding a new component type (VideoPlayer) requires opening renderPage
 *   3. renderPage is coupled to every concrete component ever invented
 *   4. No way to nest containers arbitrarily without O(depth) code duplication
 *
 * Solution (Composite):
 *   - All nodes implement PageComponent: render(ctx) + getChildren()
 *   - Leaf nodes (TextBlock, ImageGrid, Carousel) return output directly
 *   - LayoutContainer delegates render() to each child — recursion handles depth
 *   - PageRendererService calls render(root, ctx) once — the tree does the rest
 *   - Adding VideoPlayer: implement PageComponent, export from components/ — done
 */

import { TextBlock, ImageGrid, Carousel, LayoutContainer } from './components/index.js';
import { PageRendererService } from './services/index.js';
import {
  separator,
  makeCtx,
  printRenderTree,
  countNodes,
  countLeafNodes,
  maxDepth,
} from './utils/index.js';

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Composite Pattern — CMS Page Renderer Demo             ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const renderer = new PageRendererService();

  // ── Scene 1: Simple flat page (single container with leaf children) ───────

  separator('Scene 1: Flat page — LayoutContainer with Leaf children');

  const heroSection = new LayoutContainer(
    { id: 'hero', type: 'layout-container', label: 'Hero Section' },
    'column',
  );

  heroSection
    .add(new TextBlock(
      { id: 'headline', type: 'text-block', label: 'Main Headline' },
      { content: 'Build better products, faster.', variant: 'h1' },
    ))
    .add(new TextBlock(
      { id: 'subheadline', type: 'text-block', label: 'Sub-headline' },
      { content: 'The platform that scales with your team.', variant: 'p' },
    ))
    .add(new Carousel(
      { id: 'hero-carousel', type: 'carousel', label: 'Hero Carousel' },
      {
        slides: [
          {
            id: 'slide-1',
            title: 'Ship 10x Faster',
            imageUrl: '/images/hero-1.jpg',
            ctaLabel: 'Get Started',
            ctaHref: '/signup',
          },
          {
            id: 'slide-2',
            title: 'Zero Configuration',
            imageUrl: '/images/hero-2.jpg',
            ctaLabel: 'See Demo',
            ctaHref: '/demo',
          },
        ],
        autoPlay: true,
        interval: 4000,
      },
    ));

  const ctx = makeCtx();
  const result1 = renderer.render(heroSection, ctx);

  console.log('\nComponent tree:');
  console.log(printRenderTree(heroSection));
  console.log(`\nStats: ${countNodes(heroSection)} total nodes, ${countLeafNodes(heroSection)} leaves, depth ${maxDepth(heroSection)}`);
  console.log('\nRendered HTML (truncated):');
  console.log(result1.html.split('\n').slice(0, 8).join('\n') + '\n  ...');

  // ── Scene 2: Nested containers (the Composite's core power) ───────────────

  separator('Scene 2: Nested containers — LayoutContainer inside LayoutContainer');

  /**
   * This demonstrates recursive tree traversal.
   *
   * Page
   * └── HeroSection (LayoutContainer)
   *     ├── headline (TextBlock — Leaf)
   *     └── HeroCarousel (Carousel — Leaf)
   * └── BodySection (LayoutContainer)
   *     ├── LeftColumn (LayoutContainer — nested Composite)
   *     │   ├── section-title (TextBlock — Leaf)
   *     │   └── gallery (ImageGrid — Leaf)
   *     └── RightColumn (LayoutContainer — nested Composite)
   *         ├── cta-headline (TextBlock — Leaf)
   *         └── cta-body (TextBlock — Leaf)
   *
   * PageRendererService calls render(page, ctx) ONCE.
   * The tree traverses itself through recursive delegation.
   * The renderer never checks node types or manages depth.
   */

  const leftColumn = new LayoutContainer(
    { id: 'left-col', type: 'layout-container', label: 'Left Column' },
    'column',
  );
  leftColumn
    .add(new TextBlock(
      { id: 'section-title', type: 'text-block', label: 'Section Title' },
      { content: 'Our Gallery', variant: 'h2' },
    ))
    .add(new ImageGrid(
      { id: 'gallery', type: 'image-grid', label: 'Photo Gallery' },
      {
        images: [
          { src: '/images/work-1.jpg', alt: 'Work sample 1' },
          { src: '/images/work-2.jpg', alt: 'Work sample 2' },
          { src: '/images/work-3.jpg', alt: 'Work sample 3' },
        ],
        columns: 3,
        gap: 12,
      },
    ));

  const rightColumn = new LayoutContainer(
    { id: 'right-col', type: 'layout-container', label: 'Right Column' },
    'column',
  );
  rightColumn
    .add(new TextBlock(
      { id: 'cta-headline', type: 'text-block', label: 'CTA Headline' },
      { content: 'Ready to get started?', variant: 'h2' },
    ))
    .add(new TextBlock(
      { id: 'cta-body', type: 'text-block', label: 'CTA Body' },
      { content: 'Join 10,000 teams already shipping faster.', variant: 'p' },
    ));

  const bodySection = new LayoutContainer(
    { id: 'body', type: 'layout-container', label: 'Body Section' },
    'row',
  );
  bodySection.add(leftColumn).add(rightColumn);

  // The full page: a root container with two nested section containers
  const page = new LayoutContainer(
    { id: 'page', type: 'layout-container', label: 'Home Page' },
    'column',
  );
  page.add(heroSection).add(bodySection);

  const result2 = renderer.render(page, ctx);

  console.log('\nFull page component tree:');
  console.log(printRenderTree(page));
  console.log(`\nStats: ${result2.nodeCount} total nodes, ${result2.leafCount} leaves, max depth ${result2.maxDepth}`);
  console.log('\nRendered HTML (first 15 lines):');
  console.log(result2.html.split('\n').slice(0, 15).join('\n') + '\n  ...');

  // ── Scene 3: Same tree, dark theme — context swap, no code change ─────────

  separator('Scene 3: Dark theme — same tree, different context');

  /**
   * The RenderContext is passed top-down through the entire tree.
   * Every leaf uses ctx.theme to pick CSS classes.
   * We swap context without touching any component code.
   */
  const darkResult = renderer.renderDark(page, ctx);

  console.log('\nDark theme — first 6 lines of HTML:');
  console.log(darkResult.html.split('\n').slice(0, 6).join('\n') + '\n  ...');
  console.log('\nLight:', result2.html.split('\n')[1].trim());
  console.log('Dark: ', darkResult.html.split('\n')[1].trim());

  // ── Scene 4: Mobile viewport — responsive leaf behavior ───────────────────

  separator('Scene 4: Responsive rendering — mobile viewport');

  /**
   * ImageGrid uses ctx.viewport to reduce column count on mobile.
   * The renderer passes the same ctx object through the whole tree.
   * Responsive behavior is contextual — no conditional in the renderer.
   */
  const mobileCtx = makeCtx({ viewport: 'mobile' });
  const mobileResult = renderer.render(page, mobileCtx);

  // Extract the image-grid div from both renders to compare
  const desktopGridLine = result2.html.split('\n').find(l => l.includes('image-grid')) ?? '';
  const mobileGridLine = mobileResult.html.split('\n').find(l => l.includes('image-grid')) ?? '';
  console.log('\nDesktop image-grid:', desktopGridLine.trim());
  console.log('Mobile image-grid: ', mobileGridLine.trim());

  // ── Scene 5: Extensibility — new leaf type, zero renderer changes ─────────

  separator('Scene 5: Adding a new leaf type — VideoPlayer (no renderer changes)');

  /**
   * VideoPlayer is a new leaf component type added by a different team.
   * It implements PageComponent: render(ctx) + getChildren().
   * PageRendererService never changes — it works with any PageComponent.
   * This is the Open/Closed Principle in action via Composite.
   */
  class VideoPlayer implements import('./types/index.js').PageComponent {
    readonly metadata: import('./types/index.js').ComponentMetadata;

    constructor(
      metadata: import('./types/index.js').ComponentMetadata,
      private readonly videoUrl: string,
      private readonly poster: string,
    ) {
      this.metadata = metadata;
    }

    render(ctx: import('./types/index.js').RenderContext): string {
      const ind = '  '.repeat(ctx.depth);
      const themeClass = ctx.theme === 'dark' ? 'theme-dark' : 'theme-light';
      return `${ind}<video class="video-player ${themeClass}" data-id="${this.metadata.id}" src="${this.videoUrl}" poster="${this.poster}" controls></video>`;
    }

    getChildren(): readonly import('./types/index.js').PageComponent[] {
      return [];
    }
  }

  const mediaSection = new LayoutContainer(
    { id: 'media', type: 'layout-container', label: 'Media Section' },
    'column',
  );
  mediaSection
    .add(new TextBlock(
      { id: 'video-title', type: 'text-block' },
      { content: 'Watch how it works', variant: 'h2' },
    ))
    .add(new VideoPlayer(
      { id: 'demo-video', type: 'text-block', label: 'Demo Video' }, // reuses type slot
      '/videos/demo.mp4',
      '/images/video-poster.jpg',
    ));

  const videoResult = renderer.render(mediaSection, ctx);
  console.log('\nMediaSection tree (includes VideoPlayer):');
  console.log(printRenderTree(mediaSection));
  console.log('\nRendered output:');
  console.log(videoResult.html);

  // ── Summary ───────────────────────────────────────────────────────────────

  separator('Summary — What Composite achieved');

  console.log(`
  PageRendererService was written ONCE and never modified.
  It rendered all of these scenarios with the same render(root, ctx) call:

    ✓ Single Leaf nodes (TextBlock, ImageGrid, Carousel)
    ✓ Flat page (LayoutContainer with leaf children)
    ✓ Nested containers (LayoutContainer inside LayoutContainer, depth ${result2.maxDepth})
    ✓ Same tree with dark theme (context swap)
    ✓ Same tree with mobile viewport (responsive leaf behavior)
    ✓ New VideoPlayer component (zero changes to renderer or containers)

  Full page stats:
    - Total nodes in tree:  ${result2.nodeCount}
    - Leaf nodes:           ${result2.leafCount}
    - Max nesting depth:    ${result2.maxDepth}

  PageRendererService.render() never asked:
    "Is this node a TextBlock, ImageGrid, Carousel, or LayoutContainer?"
  It called root.render(ctx) — the tree did the rest through recursion.
  `);
}

main().catch(console.error);
