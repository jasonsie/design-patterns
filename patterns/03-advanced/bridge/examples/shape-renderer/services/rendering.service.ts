/**
 * RenderingService — the Context / orchestration layer.
 *
 * This service holds the Abstraction side of the Bridge: it knows about shape
 * geometry and delegates all rendering to whichever Renderer (Implementor)
 * was injected at construction time.
 *
 * The Bridge lives in the `renderer` field. The service never imports SVGRenderer,
 * CanvasRenderer, or WebGLRenderer directly — it depends only on the Renderer
 * interface. The caller decides which backend to use.
 */

import type { Renderer, RenderResult, CircleGeometry, RectGeometry, TriangleGeometry } from '../types/index.js';
import { formatResult } from '../utils/index.js';

export class RenderingService {
  private renderer: Renderer;

  constructor(renderer: Renderer) {
    this.renderer = renderer;
  }

  /** Swap the renderer at runtime — demonstrates Bridge's runtime flexibility */
  setRenderer(renderer: Renderer): void {
    this.renderer = renderer;
  }

  /** Get the name of the currently active backend */
  getBackendName(): string {
    return this.renderer.backendName;
  }

  // ─── Abstraction-level draw methods ────────────────────────────────────────

  /**
   * Draw a circle.
   * The service knows circle geometry; it delegates rendering to the backend.
   */
  drawCircle(geometry: CircleGeometry): RenderResult {
    const { center, radius } = geometry;
    const output = this.renderer.renderCircle(center.x, center.y, radius);
    return { backend: this.renderer.backendName, shape: 'circle', output };
  }

  /**
   * Draw a rectangle.
   * The service knows rectangle geometry; it delegates rendering to the backend.
   */
  drawRectangle(geometry: RectGeometry): RenderResult {
    const { origin, width, height } = geometry;
    const output = this.renderer.renderRectangle(origin.x, origin.y, width, height);
    return { backend: this.renderer.backendName, shape: 'rectangle', output };
  }

  /**
   * Draw a triangle by decomposing it into three line primitives.
   * Shows that Abstraction can compose multiple Implementor primitives.
   * The renderer never needs a renderTriangle() method — the service handles it.
   */
  drawTriangle(geometry: TriangleGeometry): RenderResult {
    const { a, b, c } = geometry;
    const lines = [
      this.renderer.renderLine(a.x, a.y, b.x, b.y),
      this.renderer.renderLine(b.x, b.y, c.x, c.y),
      this.renderer.renderLine(c.x, c.y, a.x, a.y),
    ];
    const output = lines.join('\n');
    return { backend: this.renderer.backendName, shape: 'triangle', output };
  }

  /**
   * Render a full scene (all three shapes) using the current backend.
   * Demonstrates that the same service renders any scene with any backend.
   */
  renderScene(
    circle: CircleGeometry,
    rect: RectGeometry,
    triangle: TriangleGeometry,
  ): RenderResult[] {
    return [
      this.drawCircle(circle),
      this.drawRectangle(rect),
      this.drawTriangle(triangle),
    ];
  }

  /**
   * Print a render result to stdout with a consistent format.
   */
  print(result: RenderResult): void {
    console.log(formatResult(result));
  }
}
