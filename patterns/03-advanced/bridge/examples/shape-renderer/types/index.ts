/**
 * Domain types for the shape-renderer Bridge example.
 *
 * This file defines all interfaces, types, and enums used across the example.
 * No implementation logic lives here — only contracts.
 */

// ─── Renderer interface (Implementor) ─────────────────────────────────────────

/**
 * Renderer — the Implementor interface.
 *
 * Each rendering backend (SVG, Canvas, WebGL) implements this interface.
 * The Abstraction side (shapes) depends only on this interface, never on
 * a concrete renderer class.
 */
export interface Renderer {
  /** Human-readable name for logging and diagnostics */
  readonly backendName: string;

  /** Render a filled/stroked circle at the given center with the given radius */
  renderCircle(x: number, y: number, radius: number): string;

  /** Render an axis-aligned rectangle from (x, y) with the given dimensions */
  renderRectangle(x: number, y: number, width: number, height: number): string;

  /** Render a line segment between two points */
  renderLine(x1: number, y1: number, x2: number, y2: number): string;
}

// ─── Shape geometry types ──────────────────────────────────────────────────────

/** A 2D point */
export interface Point {
  x: number;
  y: number;
}

/** Data needed to describe a circle */
export interface CircleGeometry {
  center: Point;
  radius: number;
}

/** Data needed to describe a rectangle */
export interface RectGeometry {
  origin: Point;
  width: number;
  height: number;
}

/** Data needed to describe a triangle */
export interface TriangleGeometry {
  a: Point;
  b: Point;
  c: Point;
}

// ─── Rendering output ─────────────────────────────────────────────────────────

/** The result of rendering a shape — wraps output string with metadata */
export interface RenderResult {
  /** Name of the backend that produced this output */
  backend: string;
  /** Human-readable shape type */
  shape: string;
  /** The rendered output string (SVG markup, Canvas calls, WebGL commands, etc.) */
  output: string;
}

// ─── Scene ────────────────────────────────────────────────────────────────────

/** Supported shape type identifiers */
export type ShapeType = 'circle' | 'rectangle' | 'triangle';
