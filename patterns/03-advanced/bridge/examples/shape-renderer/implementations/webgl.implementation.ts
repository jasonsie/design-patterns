// Concrete Implementor: WebGLRenderer — emits WebGL vertex-buffer draw commands.
// What makes this one different: GPU-oriented; all geometry is decomposed into
// triangle primitives and expressed as vertex buffer uploads + drawArrays calls.
// No high-level shape concept exists in WebGL — everything is triangles.

import type { Renderer } from '../types/index.js';

export class WebGLRenderer implements Renderer {
  readonly backendName = 'WebGL';

  renderCircle(x: number, y: number, radius: number): string {
    // WebGL approximates circles via triangle fans
    const segments = 32;
    const vertexCount = segments + 2; // center + ring vertices + close
    return [
      `gl.bindBuffer(gl.ARRAY_BUFFER, circleVBO)`,
      `uploadCircleVertices(${x}, ${y}, ${radius}, ${segments})`,
      `gl.drawArrays(gl.TRIANGLE_FAN, 0, ${vertexCount})`,
      `/* circle: center=(${x},${y}), r=${radius}, segments=${segments} */`,
    ].join('; ');
  }

  renderRectangle(x: number, y: number, width: number, height: number): string {
    return [
      `gl.bindBuffer(gl.ARRAY_BUFFER, rectVBO)`,
      `uploadRectVertices(${x}, ${y}, ${x + width}, ${y + height})`,
      `gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)`,
      `/* rect: (${x},${y}) ${width}x${height} */`,
    ].join('; ');
  }

  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    return [
      `gl.bindBuffer(gl.ARRAY_BUFFER, lineVBO)`,
      `uploadLineVertices(${x1}, ${y1}, ${x2}, ${y2})`,
      `gl.drawArrays(gl.LINES, 0, 2)`,
      `/* line: (${x1},${y1})→(${x2},${y2}) */`,
    ].join('; ');
  }
}
