/**
 * Bridge Pattern — Shape Renderer Example
 *
 * Demonstrates the Bridge pattern by rendering Circle, Rectangle, and Triangle
 * through SVGRenderer, CanvasRenderer, and WebGLRenderer — showing all 9
 * combinations (3 shapes × 3 renderers) without any cross-coupling between
 * the two hierarchies.
 *
 * Run: npx tsx patterns/bridge/examples/shape-renderer/index.ts
 */

import { SVGRenderer, CanvasRenderer, WebGLRenderer } from './implementations/index.js';
import { Circle, Rectangle, Triangle } from './shapes/index.js';
import { RenderingService } from './services/index.js';
import { section, printResult, printResults, printClassCountComparison } from './utils/index.js';
import type { Renderer } from './types/index.js';

// ─── Shape geometry constants ─────────────────────────────────────────────────

const CIRCLE_GEOMETRY    = { center: { x: 150, y: 150 }, radius: 75 };
const RECT_GEOMETRY      = { origin: { x: 20, y: 20 }, width: 300, height: 150 };
const TRIANGLE_GEOMETRY  = { a: { x: 150, y: 50 }, b: { x: 250, y: 200 }, c: { x: 50, y: 200 } };

// ─── Entry point ──────────────────────────────────────────────────────────────

function main(): void {
  console.log('═'.repeat(64));
  console.log('  Bridge Pattern Demo — Shape Renderer');
  console.log('  Two hierarchies (shapes + renderers) varying independently.');
  console.log('═'.repeat(64));

  const svg    = new SVGRenderer();
  const canvas = new CanvasRenderer();
  const webgl  = new WebGLRenderer();

  const renderers: Array<[string, Renderer]> = [
    ['SVG',    svg],
    ['Canvas', canvas],
    ['WebGL',  webgl],
  ];

  // ── Example 1: Core Bridge — 2 shapes × 2 renderers ───────────────────────

  section('Example 1 — Circle and Rectangle via SVG and Canvas');

  console.log('\n  Circle via SVGRenderer:');
  console.log(' ', new Circle(svg, CIRCLE_GEOMETRY).draw());

  console.log('\n  Circle via CanvasRenderer:');
  console.log(' ', new Circle(canvas, CIRCLE_GEOMETRY).draw());

  console.log('\n  Rectangle via SVGRenderer:');
  console.log(' ', new Rectangle(svg, RECT_GEOMETRY).draw());

  console.log('\n  Rectangle via CanvasRenderer:');
  console.log(' ', new Rectangle(canvas, RECT_GEOMETRY).draw());

  // ── Example 2: Adding WebGL — zero changes to shape classes ───────────────

  section('Example 2 — Adding WebGL renderer (no Shape code changed)');

  console.log('\n  Circle via WebGLRenderer:');
  console.log(' ', new Circle(webgl, CIRCLE_GEOMETRY).draw());

  console.log('\n  Rectangle via WebGLRenderer:');
  console.log(' ', new Rectangle(webgl, RECT_GEOMETRY).draw());

  // ── Example 3: Triangle composed from line primitives ─────────────────────

  section('Example 3 — Triangle (composed from renderLine × 3 per backend)');

  const triangle = new Triangle(svg, TRIANGLE_GEOMETRY);

  console.log('\n  Triangle via SVGRenderer:');
  console.log(triangle.draw().split('\n').map(l => `  ${l}`).join('\n'));

  console.log('\n  Triangle via CanvasRenderer:');
  console.log(triangle.withRenderer(canvas).draw().split('\n').map(l => `  ${l}`).join('\n'));

  console.log('\n  Triangle via WebGLRenderer:');
  console.log(triangle.withRenderer(webgl).draw().split('\n').map(l => `  ${l}`).join('\n'));

  // ── Example 4: Runtime renderer swap ──────────────────────────────────────

  section('Example 4 — Runtime renderer swap on the same shape');

  let circle = new Circle(svg, { center: { x: 200, y: 200 }, radius: 100 });

  console.log(`\n  Drawing with: ${circle.getBackendName()}`);
  console.log(' ', circle.draw());

  circle = circle.withRenderer(canvas);
  console.log(`\n  Drawing with: ${circle.getBackendName()}`);
  console.log(' ', circle.draw());

  circle = circle.withRenderer(webgl);
  console.log(`\n  Drawing with: ${circle.getBackendName()}`);
  console.log(' ', circle.draw());

  // ── Example 5: RenderingService — Abstraction as a service ────────────────

  section('Example 5 — RenderingService: Abstraction orchestrating all shapes');

  const service = new RenderingService(svg);

  console.log('\n  Full scene via SVGRenderer:');
  printResults(service.renderScene(CIRCLE_GEOMETRY, RECT_GEOMETRY, TRIANGLE_GEOMETRY));

  service.setRenderer(canvas);
  console.log('\n  Same scene via CanvasRenderer (setRenderer — runtime swap):');
  printResults(service.renderScene(CIRCLE_GEOMETRY, RECT_GEOMETRY, TRIANGLE_GEOMETRY));

  service.setRenderer(webgl);
  console.log('\n  Same scene via WebGLRenderer:');
  printResults(service.renderScene(CIRCLE_GEOMETRY, RECT_GEOMETRY, TRIANGLE_GEOMETRY));

  // ── Example 6: All 3 shapes × all 3 renderers in a loop ───────────────────

  section('Example 6 — All shapes × all renderers: 3×3 = 9 combinations');

  const svgService    = new RenderingService(svg);
  const canvasService = new RenderingService(canvas);
  const webglService  = new RenderingService(webgl);

  console.log('\n  Circle across all backends:');
  for (const svc of [svgService, canvasService, webglService]) {
    printResult(svc.drawCircle(CIRCLE_GEOMETRY));
  }

  console.log('\n  Rectangle across all backends:');
  for (const svc of [svgService, canvasService, webglService]) {
    printResult(svc.drawRectangle(RECT_GEOMETRY));
  }

  console.log('\n  Triangle across all backends:');
  for (const svc of [svgService, canvasService, webglService]) {
    printResult(svc.drawTriangle(TRIANGLE_GEOMETRY));
  }

  // ── Example 7: Class count comparison — N+M vs N×M ────────────────────────

  section('Example 7 — Class count: Bridge vs. inheritance explosion');
  printClassCountComparison();

  // ── Summary ───────────────────────────────────────────────────────────────

  console.log('═'.repeat(64));
  console.log('  Key observations:');
  console.log('  - Circle never imports SVGRenderer, CanvasRenderer, or WebGLRenderer.');
  console.log('  - SVGRenderer never imports Circle, Rectangle, or Triangle.');
  console.log('  - Both hierarchies vary independently — the Bridge holds them together.');
  console.log(`  - ${renderers.length} renderers + 3 shapes = 6 classes, not 9.`);
  console.log('═'.repeat(64));
}

main();
