/**
 * Circle — RefinedAbstraction.
 *
 * Knows what a circle *is* (center + radius).
 * Delegates *how to draw it* entirely to the Renderer (Implementor).
 * The rendering algorithm lives in the Renderer, not here.
 *
 * The Bridge: Circle holds a Renderer reference but depends only on the
 * Renderer interface — never on SVGRenderer, CanvasRenderer, or WebGLRenderer.
 */

import type { Renderer } from '../types/index.js';
import type { CircleGeometry } from '../types/index.js';

export class Circle {
  private readonly geometry: CircleGeometry;

  constructor(
    private readonly renderer: Renderer,
    geometry: CircleGeometry,
  ) {
    this.geometry = geometry;
  }

  /**
   * Draw the circle using the injected renderer's renderCircle primitive.
   * Returns the rendered output string for logging / testing.
   */
  draw(): string {
    const { center, radius } = this.geometry;
    return this.renderer.renderCircle(center.x, center.y, radius);
  }

  /**
   * Return a new Circle bound to a different renderer.
   * Demonstrates Bridge's runtime flexibility — same geometry, new backend.
   */
  withRenderer(renderer: Renderer): Circle {
    return new Circle(renderer, this.geometry);
  }

  getBackendName(): string {
    return this.renderer.backendName;
  }
}
