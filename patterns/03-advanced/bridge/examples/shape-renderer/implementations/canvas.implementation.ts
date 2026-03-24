// Concrete Implementor: CanvasRenderer — emits HTML5 Canvas 2D API call sequences.
// What makes this one different: output is imperative JavaScript method call strings
// targeting a CanvasRenderingContext2D; state machine (beginPath/stroke) is required.

import type { Renderer } from '../types/index.js';

export class CanvasRenderer implements Renderer {
  readonly backendName = 'Canvas';

  renderCircle(x: number, y: number, radius: number): string {
    return [
      'ctx.beginPath()',
      `ctx.arc(${x}, ${y}, ${radius}, 0, Math.PI * 2)`,
      'ctx.strokeStyle = "black"',
      'ctx.lineWidth = 2',
      'ctx.stroke()',
    ].join('; ');
  }

  renderRectangle(x: number, y: number, width: number, height: number): string {
    return [
      'ctx.strokeStyle = "black"',
      'ctx.lineWidth = 2',
      `ctx.strokeRect(${x}, ${y}, ${width}, ${height})`,
    ].join('; ');
  }

  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    return [
      'ctx.beginPath()',
      `ctx.moveTo(${x1}, ${y1})`,
      `ctx.lineTo(${x2}, ${y2})`,
      'ctx.strokeStyle = "black"',
      'ctx.lineWidth = 2',
      'ctx.stroke()',
    ].join('; ');
  }
}
