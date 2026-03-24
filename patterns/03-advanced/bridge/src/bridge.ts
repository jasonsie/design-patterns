/**
 * Bridge Pattern — Shape Rendering Domain
 *
 * Intent (GoF): Decouple an abstraction from its implementation so that the
 * two can vary independently.
 *
 * Participants:
 *   - Renderer          : the Implementor interface
 *   - SVGRenderer,
 *     CanvasRenderer,
 *     WebGLRenderer     : ConcreteImplementors
 *   - Shape             : the Abstraction (abstract class)
 *   - Circle,
 *     Rectangle,
 *     Triangle          : RefinedAbstractions
 */

// ─── Implementor Interface ────────────────────────────────────────────────────

/**
 * Renderer — the Implementor interface.
 *
 * Declares primitive drawing operations that every rendering backend must
 * provide. The interface is intentionally low-level: it expresses what the
 * underlying platform can do (render primitives), not what shapes want to do
 * (draw a circle). The gap between these two levels is exactly what the
 * Bridge fills.
 *
 * Adding a new rendering target (e.g., PDF, terminal) means implementing
 * this interface — zero changes to any Shape or to the Renderer interface.
 */
export interface Renderer {
  /** Human-readable name of this rendering backend */
  readonly backendName: string;

  /**
   * Render a circle primitive.
   * @param x      - center x coordinate
   * @param y      - center y coordinate
   * @param radius - circle radius
   * @returns a string representation of the rendered output (for demo/testing)
   */
  renderCircle(x: number, y: number, radius: number): string;

  /**
   * Render an axis-aligned rectangle primitive.
   * @param x      - top-left x coordinate
   * @param y      - top-left y coordinate
   * @param width  - rectangle width
   * @param height - rectangle height
   * @returns a string representation of the rendered output
   */
  renderRectangle(x: number, y: number, width: number, height: number): string;

  /**
   * Render a line segment between two points — used by Triangle and other
   * polygon shapes that compose their `draw()` from multiple line calls.
   * @param x1 - start x
   * @param y1 - start y
   * @param x2 - end x
   * @param y2 - end y
   * @returns a string representation of the rendered output
   */
  renderLine(x1: number, y1: number, x2: number, y2: number): string;
}

// ─── ConcreteImplementor 1: SVG ───────────────────────────────────────────────

/**
 * SVGRenderer — ConcreteImplementor.
 *
 * Produces SVG element strings. In a real app these would be appended to the
 * DOM or serialized to an SVG file. Here we return the markup string for
 * demonstration and testability.
 */
export class SVGRenderer implements Renderer {
  readonly backendName = 'SVG';

  renderCircle(x: number, y: number, radius: number): string {
    const svg = `<circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="black"/>`;
    console.log(`[SVG] ${svg}`);
    return svg;
  }

  renderRectangle(x: number, y: number, width: number, height: number): string {
    const svg = `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" stroke="black"/>`;
    console.log(`[SVG] ${svg}`);
    return svg;
  }

  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    const svg = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="black"/>`;
    console.log(`[SVG] ${svg}`);
    return svg;
  }
}

// ─── ConcreteImplementor 2: Canvas ────────────────────────────────────────────

/**
 * CanvasRenderer — ConcreteImplementor.
 *
 * Emits Canvas 2D API calls as strings. In a real browser context these
 * would be called on a CanvasRenderingContext2D. We produce the call strings
 * for demonstration — the exact same interface works with the real API by
 * swapping the output side.
 */
export class CanvasRenderer implements Renderer {
  readonly backendName = 'Canvas';

  renderCircle(x: number, y: number, radius: number): string {
    const calls = [
      `ctx.beginPath()`,
      `ctx.arc(${x}, ${y}, ${radius}, 0, Math.PI * 2)`,
      `ctx.stroke()`,
    ].join('; ');
    console.log(`[Canvas] ${calls}`);
    return calls;
  }

  renderRectangle(x: number, y: number, width: number, height: number): string {
    const calls = `ctx.strokeRect(${x}, ${y}, ${width}, ${height})`;
    console.log(`[Canvas] ${calls}`);
    return calls;
  }

  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    const calls = [
      `ctx.beginPath()`,
      `ctx.moveTo(${x1}, ${y1})`,
      `ctx.lineTo(${x2}, ${y2})`,
      `ctx.stroke()`,
    ].join('; ');
    console.log(`[Canvas] ${calls}`);
    return calls;
  }
}

// ─── ConcreteImplementor 3: WebGL ────────────────────────────────────────────

/**
 * WebGLRenderer — ConcreteImplementor.
 *
 * Emits WebGL-style draw commands as strings. WebGL works at the triangle
 * level, so all shapes decompose to vertex buffers. We keep it representative
 * without the boilerplate of a real GL context.
 */
export class WebGLRenderer implements Renderer {
  readonly backendName = 'WebGL';

  renderCircle(x: number, y: number, radius: number): string {
    // WebGL approximates circles with triangle fans
    const segments = 32;
    const cmd = `gl.drawArrays(gl.TRIANGLE_FAN, 0, ${segments + 2}) /* circle cx=${x} cy=${y} r=${radius} */`;
    console.log(`[WebGL] uploadCircleVertices(${x}, ${y}, ${radius}, ${segments}); ${cmd}`);
    return cmd;
  }

  renderRectangle(x: number, y: number, width: number, height: number): string {
    const cmd = `gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) /* rect x=${x} y=${y} w=${width} h=${height} */`;
    console.log(`[WebGL] uploadRectVertices(${x}, ${y}, ${width}, ${height}); ${cmd}`);
    return cmd;
  }

  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    const cmd = `gl.drawArrays(gl.LINES, 0, 2) /* line (${x1},${y1})→(${x2},${y2}) */`;
    console.log(`[WebGL] uploadLineVertices(${x1}, ${y1}, ${x2}, ${y2}); ${cmd}`);
    return cmd;
  }
}

// ─── Abstraction ──────────────────────────────────────────────────────────────

/**
 * Shape — the Abstraction (abstract base class).
 *
 * Holds a reference to the Renderer (Implementor) and declares the high-level
 * `draw()` method that subclasses (RefinedAbstractions) implement by
 * composing calls to `this.renderer`.
 *
 * The Bridge: Shape depends on the Renderer *interface*, not any concrete
 * class. You can combine any Shape subclass with any Renderer implementation
 * without touching either side.
 *
 * N shapes × M renderers = N + M classes (not N × M).
 * Without Bridge: CircleSVG, CircleCanvas, CircleWebGL, RectSVG, RectCanvas,
 * RectWebGL, TriSVG, TriCanvas, TriWebGL — 9 classes for 3×3.
 * With Bridge: Circle, Rectangle, Triangle + SVGRenderer, CanvasRenderer,
 * WebGLRenderer — 6 classes, same coverage.
 */
export abstract class Shape {
  constructor(
    /** The rendering backend — injected via constructor (composition over inheritance) */
    protected readonly renderer: Renderer,
  ) {}

  /**
   * Draw this shape using the injected renderer.
   * Subclasses implement this by calling renderer.renderXxx() primitives.
   * @returns the rendered output string (for logging/testing)
   */
  abstract draw(): string;

  /**
   * Swap the renderer at runtime.
   * This is the Bridge's runtime flexibility: the same Circle can render to
   * SVG for export, Canvas for interactive editing, WebGL for 3D preview.
   *
   * Note: unlike Strategy (which swaps algorithms at the client's request),
   * the renderer here is an *implementation detail* — the Shape's draw()
   * logic doesn't change when the renderer changes.
   */
  abstract withRenderer(renderer: Renderer): Shape;

  /** Backend name — exposed for logging and display */
  getBackendName(): string {
    return this.renderer.backendName;
  }
}

// ─── RefinedAbstraction 1: Circle ────────────────────────────────────────────

/**
 * Circle — RefinedAbstraction.
 *
 * Knows what a circle *is* (center + radius).
 * Delegates *how to draw it* entirely to the renderer.
 * The rendering algorithm lives in the Renderer, not here.
 */
export class Circle extends Shape {
  constructor(
    renderer: Renderer,
    private readonly x: number,
    private readonly y: number,
    private readonly radius: number,
  ) {
    super(renderer);
  }

  /** Draw the circle using the injected renderer's renderCircle primitive */
  draw(): string {
    return this.renderer.renderCircle(this.x, this.y, this.radius);
  }

  /** Return a new Circle bound to a different renderer */
  withRenderer(renderer: Renderer): Circle {
    return new Circle(renderer, this.x, this.y, this.radius);
  }
}

// ─── RefinedAbstraction 2: Rectangle ─────────────────────────────────────────

/**
 * Rectangle — RefinedAbstraction.
 *
 * Knows what a rectangle *is* (position + dimensions).
 * Delegates *how to draw it* to the renderer.
 */
export class Rectangle extends Shape {
  constructor(
    renderer: Renderer,
    private readonly x: number,
    private readonly y: number,
    private readonly width: number,
    private readonly height: number,
  ) {
    super(renderer);
  }

  /** Draw the rectangle using the injected renderer's renderRectangle primitive */
  draw(): string {
    return this.renderer.renderRectangle(this.x, this.y, this.width, this.height);
  }

  withRenderer(renderer: Renderer): Rectangle {
    return new Rectangle(renderer, this.x, this.y, this.width, this.height);
  }
}

// ─── RefinedAbstraction 3: Triangle ──────────────────────────────────────────

/**
 * Triangle — RefinedAbstraction.
 *
 * Knows what a triangle *is* (three vertices).
 * Delegates *how to draw it* to the renderer — decomposed into three line
 * primitives. This shows how RefinedAbstractions can compose multiple
 * renderer primitives to express complex shapes.
 *
 * Note: not every renderer needs a `renderTriangle` primitive.
 * The abstraction maps triangle geometry onto the available primitives.
 */
export class Triangle extends Shape {
  constructor(
    renderer: Renderer,
    private readonly x1: number,
    private readonly y1: number,
    private readonly x2: number,
    private readonly y2: number,
    private readonly x3: number,
    private readonly y3: number,
  ) {
    super(renderer);
  }

  /**
   * Draw the triangle as three connected line segments.
   * Each edge calls renderer.renderLine() — the renderer decides how to
   * represent a line in SVG, Canvas, or WebGL.
   */
  draw(): string {
    const edge1 = this.renderer.renderLine(this.x1, this.y1, this.x2, this.y2);
    const edge2 = this.renderer.renderLine(this.x2, this.y2, this.x3, this.y3);
    const edge3 = this.renderer.renderLine(this.x3, this.y3, this.x1, this.y1);
    return [edge1, edge2, edge3].join('\n');
  }

  withRenderer(renderer: Renderer): Triangle {
    return new Triangle(renderer, this.x1, this.y1, this.x2, this.y2, this.x3, this.y3);
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Bridge — shapes and renderers as composable functions.
 *
 * In the functional variant:
 * - A shape is a function from Renderer → string
 * - A renderer is a plain object satisfying the Renderer interface
 * - "Bridging" is just partial application: pass the renderer last
 *
 * No classes needed — the key insight is that composition replaces inheritance
 * in both dimensions simultaneously.
 */

export type DrawFn = () => string;

/** Shape factory — returns a draw function pre-bound to a renderer */
export function createShape(
  type: 'circle' | 'rect' | 'triangle',
  renderer: Renderer,
  ...args: number[]
): DrawFn {
  switch (type) {
    case 'circle': {
      const [x, y, radius] = args;
      return () => renderer.renderCircle(x, y, radius);
    }
    case 'rect': {
      const [x, y, w, h] = args;
      return () => renderer.renderRectangle(x, y, w, h);
    }
    case 'triangle': {
      const [x1, y1, x2, y2, x3, y3] = args;
      return () => [
        renderer.renderLine(x1, y1, x2, y2),
        renderer.renderLine(x2, y2, x3, y3),
        renderer.renderLine(x3, y3, x1, y1),
      ].join('\n');
    }
    default: {
      const _exhaustive: never = type;
      throw new Error(`Unknown shape type: ${_exhaustive}`);
    }
  }
}

/**
 * Higher-order bridge — given a shape "descriptor" function that needs a renderer,
 * return a function that accepts any renderer and produces a DrawFn.
 *
 * This makes the Bridge relationship explicit as a function type:
 *   ShapeDescriptor = (renderer: Renderer) => DrawFn
 */
export type ShapeDescriptor = (renderer: Renderer) => DrawFn;

/** Circle descriptor — shape knowledge without renderer binding */
export function circleDescriptor(x: number, y: number, radius: number): ShapeDescriptor {
  return (renderer: Renderer): DrawFn =>
    () => renderer.renderCircle(x, y, radius);
}

/** Rectangle descriptor — shape knowledge without renderer binding */
export function rectDescriptor(x: number, y: number, w: number, h: number): ShapeDescriptor {
  return (renderer: Renderer): DrawFn =>
    () => renderer.renderRectangle(x, y, w, h);
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Bridge Pattern Demo — Shape Rendering System');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant: all 3 shapes × 3 renderers ───────────────────────────────

  const svg    = new SVGRenderer();
  const canvas = new CanvasRenderer();
  const webgl  = new WebGLRenderer();

  console.log('\n── Circle × SVG / Canvas / WebGL ───────────────────────');
  const circle = new Circle(svg, 100, 100, 50);
  circle.draw();

  const circleCanvas = circle.withRenderer(canvas);
  circleCanvas.draw();

  const circleWebGL = circle.withRenderer(webgl);
  circleWebGL.draw();

  console.log('\n── Rectangle × SVG / Canvas / WebGL ────────────────────');
  const rect = new Rectangle(svg, 20, 20, 200, 100);
  rect.draw();
  rect.withRenderer(canvas).draw();
  rect.withRenderer(webgl).draw();

  console.log('\n── Triangle × SVG / Canvas / WebGL ─────────────────────');
  const triangle = new Triangle(svg, 50, 0, 100, 100, 0, 100);
  triangle.draw();
  triangle.withRenderer(canvas).draw();
  triangle.withRenderer(webgl).draw();

  // ── Runtime renderer swap — same object, different output ─────────────────

  console.log('\n── Runtime renderer swap ────────────────────────────────');
  let shape: Shape = new Circle(svg, 200, 200, 75);
  console.log(`Drawing with ${shape.getBackendName()}:`);
  shape.draw();

  shape = shape.withRenderer(webgl);
  console.log(`Drawing with ${shape.getBackendName()}:`);
  shape.draw();

  // ── Functional Variant ────────────────────────────────────────────────────

  console.log('\n── Functional: createShape ──────────────────────────────');
  const drawCircleSVG    = createShape('circle',   svg,    150, 150, 60);
  const drawCircleCanvas = createShape('circle',   canvas, 150, 150, 60);
  const drawRectSVG      = createShape('rect',     svg,    10, 10, 80, 40);
  const drawRectCanvas   = createShape('rect',     canvas, 10, 10, 80, 40);

  drawCircleSVG();
  drawCircleCanvas();
  drawRectSVG();
  drawRectCanvas();

  console.log('\n── Functional: ShapeDescriptor (bridge as function type) ─');
  const myCircle = circleDescriptor(300, 300, 90);
  const myRect   = rectDescriptor(50, 50, 120, 60);

  // Render the same descriptors with different backends
  myCircle(svg)();
  myCircle(canvas)();
  myRect(svg)();
  myRect(canvas)();

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation:');
  console.log('  3 shapes + 3 renderers = 6 classes, not 9.');
  console.log('  Circle never imports SVGRenderer or CanvasRenderer.');
  console.log('  SVGRenderer never imports Circle or Rectangle.');
  console.log('  Both hierarchies vary independently.');
  console.log('═══════════════════════════════════════════════════════');
}

demo().catch(console.error);
