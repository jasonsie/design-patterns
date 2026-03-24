# Bridge

## Design Scenario (設計情境)

> **EN**: You have a growing Shape hierarchy (Circle, Rectangle, Triangle) that must render in multiple ways (SVG, Canvas, WebGL). Using inheritance creates a class explosion: CircleSVG, CircleCanvas, CircleWebGL, RectangleSVG, RectangleCanvas… Adding a new renderer requires subclassing every shape; adding a new shape requires subclassing for every renderer. Bridge decouples the abstraction (Shape) from the implementation (Renderer) so both can grow independently.
> **中文**: 你有一個持續增長的 Shape 層級（Circle、Rectangle、Triangle），需要以多種方式渲染（SVG、Canvas、WebGL）。繼承導致類別爆炸：CircleSVG、CircleCanvas、CircleWebGL、RectangleSVG、RectangleCanvas… 新增一個 Renderer 需要對每個 Shape 建立子類別；新增一個 Shape 需要對每個 Renderer 建立子類別。Bridge 將抽象（Shape）和實作（Renderer）解耦，讓兩者可以獨立演化。

---

## [R] Requirements Exploration

### Core Problem

You have two orthogonal dimensions of variation: **what** you're drawing (shape geometry) and **how** you're drawing it (rendering backend). When you model both via inheritance, they collapse into a single hierarchy that must account for every combination:

```
Without Bridge:
  Shape
  ├── CircleSVG
  ├── CircleCanvas
  ├── CircleWebGL
  ├── RectangleSVG
  ├── RectangleCanvas
  ├── RectangleWebGL
  ├── TriangleSVG
  ├── TriangleCanvas
  └── TriangleWebGL   ← 9 classes for 3×3
```

Adding a fourth renderer (e.g., PDF) requires three new classes. Adding a fourth shape requires three new classes. The hierarchy grows as N × M.

Bridge separates the two dimensions into independent hierarchies connected by composition:

```
With Bridge:
  Shape (holds renderer)        Renderer (interface)
  ├── Circle  ─────────────────► SVGRenderer
  ├── Rectangle ───────────────► CanvasRenderer
  └── Triangle ────────────────► WebGLRenderer

  3 + 3 = 6 classes for the same coverage.
  Adding a renderer = 1 class. Adding a shape = 1 class.
```

### When to Use This Pattern

- You have **two independent dimensions of variation** — a class hierarchy that must vary in two separate directions simultaneously
- You want to avoid a **permanent binding** between abstraction and implementation — either should be selectable at runtime
- Both abstraction and implementation hierarchies should be extensible independently through subclassing
- Changes to the implementation should have **no impact on clients** of the abstraction
- You have a **proliferating class hierarchy** and suspect inheritance is creating the problem

### When NOT to Use It

- You have only one dimension of variation — a simpler interface + composition is sufficient
- The two dimensions never vary independently — if every new shape always pairs with a new renderer, there's no combinatorial explosion to prevent
- The abstraction and implementation are stable — Bridge adds a layer of indirection for a problem that doesn't exist yet
- Performance is critical and the extra virtual dispatch indirection is measurable

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Composition over inheritance — replace an N×M inheritance explosion with N+M composable classes connected via an interface

### Structure

```
Abstraction                          Implementor
────────────────────────────         ──────────────────────────
Shape                                <<interface>>
──────────────────────────────       Renderer
- renderer: Renderer     ──────────► ──────────────────────────
──────────────────────────────       + renderCircle(...)
+ draw(): string    (abstract)       + renderRectangle(...)
+ withRenderer(r): Shape             + renderLine(...)
                                     ──────────────────────────
     △ extends                            △ implements
     │                           ┌────────┼────────┐
     │                           │        │        │
 ┌───┴───────────┐         SVGRenderer  Canvas  WebGL
 │               │         Renderer    Renderer Renderer
Circle         Rectangle
Triangle
(RefinedAbstractions)
```

### Participants

| Role | Description |
|------|-------------|
| `Renderer` | The Implementor interface — declares primitive drawing operations (`renderCircle`, `renderRectangle`, `renderLine`). Shape depends only on this interface. |
| `SVGRenderer` | ConcreteImplementor — produces SVG markup strings |
| `CanvasRenderer` | ConcreteImplementor — emits Canvas 2D API call sequences |
| `WebGLRenderer` | ConcreteImplementor — emits WebGL vertex buffer draw commands |
| `Shape` | The Abstraction — holds `renderer: Renderer`, declares abstract `draw()`, exposes `withRenderer()` for runtime swaps |
| `Circle` | RefinedAbstraction — knows circle geometry, delegates rendering to `renderer.renderCircle()` |
| `Rectangle` | RefinedAbstraction — knows rectangle geometry, delegates to `renderer.renderRectangle()` |
| `Triangle` | RefinedAbstraction — knows triangle geometry, decomposes into three `renderer.renderLine()` calls |

### Collaborations

```
Client       Circle          SVGRenderer
  │              │                  │
  │  draw()      │                  │
  │─────────────►│                  │
  │              │  renderCircle(   │
  │              │    x, y, radius  │
  │              │─────────────────►│
  │              │                  │ produces SVG string
  │              │◄─────────────────│
  │◄─────────────│                  │
  │  "<circle …>"│                  │
```

The abstraction (`Circle`) and implementation (`SVGRenderer`) communicate only through the `Renderer` interface. Neither imports the other's concrete class.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Implementor — the "how to draw" side
interface Renderer {
  readonly backendName: string;
  renderCircle(x: number, y: number, radius: number): string;
  renderRectangle(x: number, y: number, width: number, height: number): string;
  renderLine(x1: number, y1: number, x2: number, y2: number): string;
}

// Abstraction — the "what to draw" side
abstract class Shape {
  constructor(protected readonly renderer: Renderer) {}
  abstract draw(): string;
  abstract withRenderer(renderer: Renderer): Shape;
  getBackendName(): string { return this.renderer.backendName; }
}

// Functional variant — the bridge as a function type
type DrawFn = () => string;
type ShapeDescriptor = (renderer: Renderer) => DrawFn;
```

### Type Relationships

- `Renderer` is the **Implementor interface** — the stable contract between the two hierarchies
- `SVGRenderer`, `CanvasRenderer`, `WebGLRenderer` **implement** `Renderer` (concrete implementations)
- `Shape` is the **Abstraction** — composes a `Renderer` via its constructor
- `Circle`, `Rectangle`, `Triangle` **extend** `Shape` (refined abstractions) — they know geometry but not rendering
- `ShapeDescriptor` is the functional bridge: a function that takes a `Renderer` and returns a `DrawFn`

---

## [I] Interface Definition

### Public API

```typescript
// 1. Instantiate a renderer (implementation side)
const svg    = new SVGRenderer();
const canvas = new CanvasRenderer();

// 2. Instantiate a shape bound to a renderer (abstraction + implementation connected)
const circle = new Circle(svg, 100, 100, 50);
circle.draw();
// → '<circle cx="100" cy="100" r="50" fill="none" stroke="black"/>'

// 3. Same shape, different renderer — no shape code changes
const canvasCircle = circle.withRenderer(canvas);
canvasCircle.draw();
// → 'ctx.beginPath(); ctx.arc(100, 100, 50, 0, Math.PI * 2); ctx.stroke()'

// 4. New shape — works with all existing renderers immediately
const rect = new Rectangle(svg, 20, 20, 200, 100);
rect.draw(); // → '<rect x="20" y="20" width="200" height="100" .../>'

// 5. Functional variant — no classes needed
const drawCircle = createShape('circle', svg, 100, 100, 50);
drawCircle(); // → same SVG string as circle.draw()

// 6. ShapeDescriptor — maximum decoupling
const myCircle: ShapeDescriptor = circleDescriptor(100, 100, 50);
myCircle(svg)();    // → SVG output
myCircle(canvas)(); // → Canvas output
myCircle(webgl)();  // → WebGL output
```

### Extension Points

Adding a new renderer (e.g., PDF):

```typescript
class PDFRenderer implements Renderer {
  readonly backendName = 'PDF';

  renderCircle(x, y, radius) { return `pdf.circle(${x},${y},${radius})`; }
  renderRectangle(x, y, w, h) { return `pdf.rect(${x},${y},${w},${h})`; }
  renderLine(x1, y1, x2, y2) { return `pdf.line(${x1},${y1},${x2},${y2})`; }
}

// Immediately works with all existing shapes — zero Shape code changes
const pdf = new PDFRenderer();
new Circle(pdf, 100, 100, 50).draw();
new Rectangle(pdf, 0, 0, 200, 100).draw();
new Triangle(pdf, 0, 0, 100, 0, 50, 100).draw();
```

Adding a new shape (e.g., Polygon):

```typescript
class Polygon extends Shape {
  constructor(renderer: Renderer, private readonly points: [number, number][]) {
    super(renderer);
  }

  draw(): string {
    const lines: string[] = [];
    for (let i = 0; i < this.points.length; i++) {
      const [x1, y1] = this.points[i];
      const [x2, y2] = this.points[(i + 1) % this.points.length];
      lines.push(this.renderer.renderLine(x1, y1, x2, y2));
    }
    return lines.join('\n');
  }

  withRenderer(renderer: Renderer): Polygon {
    return new Polygon(renderer, this.points);
  }
}

// Immediately works with all existing renderers — zero Renderer code changes
new Polygon(svg, [[0,0],[100,0],[100,100],[0,100]]).draw();
new Polygon(canvas, [[0,0],[100,0],[100,100],[0,100]]).draw();
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Bridge, pp. 151–161):

1. **Decoupling interface and implementation.** Neither imports the other's concrete class. The abstraction can switch implementations at runtime (`withRenderer()`). Clients are shielded from implementation changes entirely.
2. **Improved extensibility.** Both hierarchies extend independently. Adding a renderer requires one class; adding a shape requires one class. The N+M growth replaces N×M.
3. **Hiding implementation details from clients.** Clients only call `shape.draw()`. They never see SVG elements, Canvas API calls, or WebGL buffers — those are hidden behind the Renderer abstraction.
4. **One more layer of indirection.** Bridge introduces an extra virtual dispatch. For most rendering scenarios this is negligible, but in tight animation loops (60fps, thousands of draw calls) the overhead can add up. Profile before optimizing.
5. **Complexity for simple cases.** If you truly only have one shape and one renderer today, Bridge is over-engineering. The pattern pays off when both dimensions grow.

### Bridge vs. Adapter — A Common Confusion

Both patterns involve an interface that mediates between two types, but their *intent* and *timing* differ:

| Dimension | Bridge | Adapter |
|-----------|--------|---------|
| Intent | Make two hierarchies vary independently (designed upfront) | Make an incompatible interface work (retrofitted) |
| Timing | Designed from the start with variation in mind | Applied after the fact to fix a mismatch |
| Metaphor | Two rails of a bridge — independent but connected | A socket adapter — forced fit between two incompatible plugs |
| Analogy | Shape rendering with pluggable backends | Wrapping a legacy API to match a modern interface |

### TypeScript-Specific Considerations

- **Abstract class vs. interface for Abstraction**: `Shape` is an abstract class (not an interface) because it carries state (`renderer`) and shared behavior (`getBackendName()`). The `Renderer` side is an interface because ConcreteImplementors need no shared state.
- **`withRenderer()` returns `Shape`**: Typing the return as the concrete subtype (e.g., `Circle`) would be more precise but requires covariant return types. Returning `Shape` is simpler and sufficient for the pattern.
- **Functional variant as `ShapeDescriptor`**: The type `(renderer: Renderer) => DrawFn` is the functional expression of the Bridge — it makes the dependency on `Renderer` explicit in the type signature, and the composition happens at function application time rather than at `new` time.
- **Readonly on renderer field**: Declaring `protected readonly renderer` prevents subclasses from reassigning the renderer field directly — mutations go through `withRenderer()` which returns a new instance (immutability-friendly).

### Real-World Usage in the Wild

- **Java AWT/Swing**: `java.awt.Component` (Abstraction) delegates rendering to a `ComponentPeer` (Implementor). Each platform (Windows, macOS, Linux) has a concrete peer. The component hierarchy and platform hierarchy vary independently — this is textbook Bridge.
- **JDBC**: `java.sql.Connection`, `Statement`, `ResultSet` are the abstraction. Each database vendor (MySQL, PostgreSQL, Oracle) ships a JDBC driver that implements the interfaces. Application code never changes when switching databases.
- **Three.js / WebGL abstraction layers**: Libraries like Three.js define a `Material`/`Geometry` abstraction (shapes you can reason about) on top of a renderer (`WebGLRenderer`, `SVGRenderer`). The same scene graph renders to different targets by swapping the renderer — Bridge at scale.
- **React's reconciler**: React separates the reconciler (component tree diffing — the abstraction) from the renderer (DOM, React Native, test renderer — the implementation). `ReactDOM.render()` and `ReactNative.render()` share the reconciler via the Bridge; adding a new target (e.g., `react-pdf`) requires only a new renderer.
- **Winston / Pino logging**: A logger (abstraction: log at level, with metadata) is bridged to transports (implementation: write to console, file, HTTP, Elasticsearch). Adding a new transport doesn't touch the logger API; adding a new log level doesn't touch the transports.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Adapter | Similar structure, different intent | Adapter makes incompatible interfaces work after the fact. Bridge designs for independent variation from the start. |
| Abstract Factory | Complement | An Abstract Factory can create and configure a Bridge: the factory produces the correct Implementor for the current platform, injecting it into the Abstraction. |
| Strategy | Similar composition | Both use composition to delegate behavior. Bridge delegates *platform-specific* implementation; Strategy delegates *interchangeable algorithms*. Bridge has two class hierarchies; Strategy typically has one. |
| Decorator | Complement | Decorator adds responsibilities to a Shape without changing its interface. Bridge changes the rendering backend without changing the Shape's draw interface. They can be combined: decorate a Shape, then render via Bridge. |
| Template Method | Contrast | Template Method uses inheritance to fix the algorithm skeleton and vary steps. Bridge uses composition to vary the entire implementation. Prefer Bridge when both the abstraction and implementation change frequently. |

### Key Design Insights

1. **The Bridge is the `renderer` field.** Everything else — the abstract base class, the concrete shapes, the concrete renderers — is scaffolding around that one composition relationship.
2. **The Renderer interface is intentionally primitive.** It expresses what the *platform* can do (`renderCircle`), not what *shapes* want to do. The RefinedAbstractions map shape geometry onto platform primitives — that mapping is the Abstraction's job.
3. **N+M vs N×M is the value proposition.** In a 3×3 scenario the gain is modest (6 vs 9). At 5 shapes × 6 renderers it's 11 vs 30. At 10 × 10 it's 20 vs 100. The pattern's value compounds with the number of variants.
4. **Common mistake — one-sided variation**: If you only need multiple renderers for a single shape type, you don't need Bridge — you need Strategy (swap the rendering algorithm). Bridge is warranted when *both* sides grow independently. Misapplying Bridge to a single-dimension variation adds indirection with no benefit.
