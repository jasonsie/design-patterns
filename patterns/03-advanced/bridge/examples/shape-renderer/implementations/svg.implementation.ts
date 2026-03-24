// Concrete Implementor: SVGRenderer — produces W3C SVG element markup strings.
// What makes this one different: output is declarative XML; shapes are elements
// in a document tree rather than imperative draw calls.

import type { Renderer } from '../types/index.js';

export class SVGRenderer implements Renderer {
  readonly backendName = 'SVG';

  renderCircle(x: number, y: number, radius: number): string {
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="black" stroke-width="2"/>`;
  }

  renderRectangle(x: number, y: number, width: number, height: number): string {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" stroke="black" stroke-width="2"/>`;
  }

  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="black" stroke-width="2"/>`;
  }
}
