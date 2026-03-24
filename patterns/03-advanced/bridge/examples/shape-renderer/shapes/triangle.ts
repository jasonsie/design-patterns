/**
 * Triangle — RefinedAbstraction.
 *
 * Knows what a triangle *is* (three vertices).
 * Delegates *how to draw it* to the Renderer by composing three renderLine
 * primitives. No renderer needs a dedicated renderTriangle() method —
 * the Abstraction maps triangle geometry onto available primitives.
 *
 * This illustrates that RefinedAbstractions can compose multiple Implementor
 * primitives to express shapes that the Implementor interface doesn't name
 * directly.
 */

import type { Renderer, TriangleGeometry } from '../types/index.js';

export class Triangle {
  private readonly geometry: TriangleGeometry;

  constructor(
    private readonly renderer: Renderer,
    geometry: TriangleGeometry,
  ) {
    this.geometry = geometry;
  }

  /**
   * Draw the triangle as three connected line segments.
   * Each edge calls renderer.renderLine() — the renderer decides how to
   * represent a line in SVG, Canvas, or WebGL.
   */
  draw(): string {
    const { a, b, c } = this.geometry;
    const edge1 = this.renderer.renderLine(a.x, a.y, b.x, b.y);
    const edge2 = this.renderer.renderLine(b.x, b.y, c.x, c.y);
    const edge3 = this.renderer.renderLine(c.x, c.y, a.x, a.y);
    return [edge1, edge2, edge3].join('\n');
  }

  /**
   * Return a new Triangle bound to a different renderer.
   */
  withRenderer(renderer: Renderer): Triangle {
    return new Triangle(renderer, this.geometry);
  }

  getBackendName(): string {
    return this.renderer.backendName;
  }
}
