/**
 * Rectangle — RefinedAbstraction.
 *
 * Knows what a rectangle *is* (origin + dimensions).
 * Delegates *how to draw it* to the Renderer (Implementor).
 */

import type { Renderer, RectGeometry } from '../types/index.js';

export class Rectangle {
  private readonly geometry: RectGeometry;

  constructor(
    private readonly renderer: Renderer,
    geometry: RectGeometry,
  ) {
    this.geometry = geometry;
  }

  /**
   * Draw the rectangle using the injected renderer's renderRectangle primitive.
   * Returns the rendered output string for logging / testing.
   */
  draw(): string {
    const { origin, width, height } = this.geometry;
    return this.renderer.renderRectangle(origin.x, origin.y, width, height);
  }

  /**
   * Return a new Rectangle bound to a different renderer.
   */
  withRenderer(renderer: Renderer): Rectangle {
    return new Rectangle(renderer, this.geometry);
  }

  getBackendName(): string {
    return this.renderer.backendName;
  }
}
