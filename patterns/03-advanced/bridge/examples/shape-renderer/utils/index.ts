/**
 * Utility helpers for the shape-renderer Bridge example.
 *
 * Pure formatting and display functions — no pattern logic lives here.
 */

import type { RenderResult } from '../types/index.js';

/** Print a divider with a section title */
export function section(title: string): void {
  console.log(`\n${'─'.repeat(64)}`);
  console.log(`  ${title}`);
  console.log('─'.repeat(64));
}

/** Format a RenderResult for console output */
export function formatResult(result: RenderResult): string {
  return `  [${result.backend.padEnd(6)}] ${result.shape}: ${result.output}`;
}

/** Print a RenderResult to stdout */
export function printResult(result: RenderResult): void {
  console.log(formatResult(result));
}

/** Print all results in a results array */
export function printResults(results: RenderResult[]): void {
  for (const result of results) {
    printResult(result);
  }
}

/**
 * Print a comparison table showing class-count growth with vs without Bridge.
 * Illustrates N+M (Bridge) vs N×M (pure inheritance) class explosion.
 */
export function printClassCountComparison(): void {
  console.log(`
  Without Bridge (pure inheritance):
  ┌─────────────┬──────────────────────────────────────────────┐
  │ Renderers → │  SVG           Canvas          WebGL         │
  ├─────────────┼──────────────────────────────────────────────┤
  │  Circle     │  CircleSVG     CircleCanvas    CircleWebGL   │
  │  Rectangle  │  RectSVG       RectCanvas      RectWebGL     │
  │  Triangle   │  TriSVG        TriCanvas        TriWebGL     │
  └─────────────┴──────────────────────────────────────────────┘
  3 shapes × 3 renderers = 9 classes
  Adding a 4th renderer requires 3 new classes.
  Adding a 4th shape requires 3 new classes.

  With Bridge (composition):
  ┌──────────────────────┬──────────────────────────┐
  │  Abstractions        │  Implementations         │
  ├──────────────────────┼──────────────────────────┤
  │  Circle              │  SVGRenderer             │
  │  Rectangle           │  CanvasRenderer          │
  │  Triangle            │  WebGLRenderer           │
  └──────────────────────┴──────────────────────────┘
  3 + 3 = 6 classes for the same coverage.
  Adding a 4th renderer = 1 new class.
  Adding a 4th shape    = 1 new class.
  Total growth: N + M, not N × M.
`);
}
