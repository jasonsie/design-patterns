# Bridge

## Design Scenario (設計情境)

> **EN**: You're building a cross-platform UI component library. Components like `Button`, `Checkbox`, and `Modal` must render on three platforms — browser DOM, React Native, and a server-side HTML string renderer. Each platform has a completely different drawing API. Adding a new component today requires implementing it three times; adding a new platform requires updating every component. The two dimensions keep colliding. How do you architect this so each side can grow independently?
>
> **中文**: 你正在建立一個跨平台 UI 元件庫。`Button`、`Checkbox`、`Modal` 等元件必須在三個平台上渲染——瀏覽器 DOM、React Native 和伺服器端 HTML 字串渲染器。每個平台有完全不同的繪圖 API。今天新增一個元件需要實作三次；新增一個平台需要更新每個元件。這兩個維度不斷衝突。你如何設計架構，讓兩端可以獨立演化？

---

## [R] Requirements Exploration

### Core Problem

You have two orthogonal dimensions of variation: **what** you're drawing (component abstraction) and **how** you're drawing it (platform implementation). When both dimensions are modelled via a single inheritance hierarchy, they produce a combinatorial explosion:

```
Without Bridge (inheritance explosion):
  UIComponent
  ├── ButtonDOM
  ├── ButtonNative
  ├── ButtonSSR
  ├── CheckboxDOM
  ├── CheckboxNative
  ├── CheckboxSSR
  ├── ModalDOM
  ├── ModalNative
  └── ModalSSR   ← 9 classes for 3×3
```

Adding a fourth platform (e.g., terminal TUI) requires three new classes. Adding a fourth component requires three more. The hierarchy grows as N × M.

The Bridge pattern separates the two dimensions into independent hierarchies connected by composition:

```
With Bridge:
  UIComponent (holds platform)      Platform (interface)
  ├── Button  ─────────────────────► DOMPlatform
  ├── Checkbox ────────────────────► NativePlatform
  └── Modal   ─────────────────────► SSRPlatform

  3 + 3 = 6 classes for the same coverage.
  Adding a platform = 1 class. Adding a component = 1 class.
```

### When to Use This Pattern

- You have **two independent dimensions of variation** — abstraction and implementation must each grow in their own direction
- You want to avoid a **permanent binding** between abstraction and implementation — either should be selectable at runtime
- **Changes to the implementation** should have no impact on clients of the abstraction
- You have a **proliferating class hierarchy** where inheritance is the root cause of the explosion
- You want to **share an implementation** among multiple objects and hide that fact from the client

### When NOT to Use It

- You have only one dimension of variation — a simple interface + delegation is sufficient
- The two dimensions never vary independently — if every new component always pairs with a new platform, there is no combinatorial explosion to prevent
- The abstraction and implementation are both stable — Bridge adds a layer of indirection for a problem that does not exist yet
- Performance is critical and the extra virtual dispatch indirection is measurable in tight loops

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Composition over inheritance — replace an N×M inheritance explosion with N+M composable classes connected via an interface

### Structure

```
    Abstraction                          Implementor
    ─────────────────────────            ──────────────────────────
    Shape                                «interface»
    ─────────────────────────            Renderer
    # impl: Renderer  ──────────────────► ─────────────────────────
    ─────────────────────────            + renderCircle(...)
    + draw(): string  (abstract)         + renderRectangle(...)
    + withRenderer(r): Shape             + renderLine(...)
                                         ─────────────────────────
         △ extends                           △ implements
         │                            ┌──────┼──────┐
    ┌────┴─────────┐             SVGRenderer  Canvas  WebGL
    │              │             Renderer    Renderer Renderer
  Circle        Rectangle
  Triangle
  (RefinedAbstractions)
```

### Participants

| Role | Description |
|------|-------------|
| `Renderer` | The **Implementor** interface — declares primitive drawing operations. Shape depends only on this interface, never on a concrete renderer. |
| `SVGRenderer` | **ConcreteImplementor** — produces W3C SVG markup strings |
| `CanvasRenderer` | **ConcreteImplementor** — emits HTML5 Canvas 2D API call sequences |
| `WebGLRenderer` | **ConcreteImplementor** — emits WebGL vertex-buffer draw commands |
| `Shape` | The **Abstraction** — holds `renderer: Renderer`, declares abstract `draw()`, exposes `withRenderer()` for runtime swaps |
| `Circle` | **RefinedAbstraction** — knows circle geometry, delegates rendering to `renderer.renderCircle()` |
| `Rectangle` | **RefinedAbstraction** — knows rectangle geometry, delegates to `renderer.renderRectangle()` |
| `Triangle` | **RefinedAbstraction** — knows triangle geometry, decomposes into three `renderer.renderLine()` calls |

### Collaborations

```
Client         Circle           SVGRenderer
  │               │                  │
  │  draw()       │                  │
  │──────────────►│                  │
  │               │  renderCircle(   │
  │               │    x, y, radius  │
  │               │─────────────────►│
  │               │                  │ produces SVG string
  │               │◄─────────────────│
  │◄──────────────│                  │
  │  "<circle …>" │                  │
```

The Abstraction (`Circle`) and the ConcreteImplementor (`SVGRenderer`) communicate only through the `Renderer` interface. Neither imports the other's concrete class.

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

// Functional variant — the Bridge expressed as a function type
type DrawFn = () => string;
type ShapeDescriptor = (renderer: Renderer) => DrawFn;
```

### Type Relationships

- `Renderer` is the **Implementor interface** — the stable contract between the two hierarchies
- `SVGRenderer`, `CanvasRenderer`, `WebGLRenderer` **implement** `Renderer` (concrete implementations, the right side)
- `Shape` is the **Abstraction** — composes a `Renderer` via its constructor field
- `Circle`, `Rectangle`, `Triangle` **extend** `Shape` (RefinedAbstractions) — they know geometry but not rendering
- `ShapeDescriptor` is the functional bridge: a function `(renderer: Renderer) => DrawFn` that makes the dependency explicit in the type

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
// → '<circle cx="100" cy="100" r="50" fill="none" stroke="black" stroke-width="2"/>'

// 3. Same shape, different renderer — no Shape code changes
const canvasCircle = circle.withRenderer(canvas);
canvasCircle.draw();
// → 'ctx.beginPath(); ctx.arc(100, 100, 50, 0, Math.PI * 2); ctx.stroke()'

// 4. New shape — works with all existing renderers immediately
const rect = new Rectangle(svg, 20, 20, 200, 100);
rect.draw(); // → '<rect x="20" y="20" width="200" height="100" .../>'

// 5. Functional variant — no classes needed
const drawCircle = createShape('circle', svg, 100, 100, 50);
drawCircle(); // → same SVG string

// 6. ShapeDescriptor — maximum decoupling
const myCircle: ShapeDescriptor = circleDescriptor(100, 100, 50);
myCircle(svg)();    // → SVG output
myCircle(canvas)(); // → Canvas output
myCircle(webgl)();  // → WebGL output
```

### Extension Points

Adding a new renderer (e.g., PDF) — zero changes to any Shape:

```typescript
class PDFRenderer implements Renderer {
  readonly backendName = 'PDF';
  renderCircle(x: number, y: number, radius: number): string {
    return `pdf.drawCircle(${x}, ${y}, ${radius})`;
  }
  renderRectangle(x: number, y: number, w: number, h: number): string {
    return `pdf.drawRect(${x}, ${y}, ${w}, ${h})`;
  }
  renderLine(x1: number, y1: number, x2: number, y2: number): string {
    return `pdf.drawLine(${x1}, ${y1}, ${x2}, ${y2})`;
  }
}

const pdf = new PDFRenderer();
new Circle(pdf, 100, 100, 50).draw();    // works immediately
new Rectangle(pdf, 0, 0, 200, 100).draw();
new Triangle(pdf, 0, 0, 100, 0, 50, 100).draw();
```

Adding a new shape (e.g., Polygon) — zero changes to any Renderer:

```typescript
class Polygon extends Shape {
  constructor(renderer: Renderer, private readonly points: [number, number][]) {
    super(renderer);
  }
  draw(): string {
    return this.points.map((p, i) => {
      const next = this.points[(i + 1) % this.points.length];
      return this.renderer.renderLine(p[0], p[1], next[0], next[1]);
    }).join('\n');
  }
  withRenderer(renderer: Renderer): Polygon {
    return new Polygon(renderer, this.points);
  }
}
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Bridge, pp. 151–161):

1. **Decoupling interface and implementation.** An implementation is not permanently bound to an interface. The implementation of an abstraction can be configured at run-time. It is even possible for an object to change its implementation at run-time. Decoupling Abstraction and Implementor also eliminates compile-time dependencies on the implementation.
2. **Improved extensibility.** You can extend the Abstraction and Implementor hierarchies independently. The N+M class count replaces N×M — each new class only touches one hierarchy.
3. **Hiding implementation details from clients.** You can shield clients from implementation details — the Implementor object can be created and destroyed in `Abstraction`'s constructor, or a default can be set automatically. Clients see only `draw()`, never the rendering internals.
4. **One more layer of indirection.** The extra virtual dispatch is negligible for most rendering scenarios. In tight loops (60fps, thousands of draw calls) the indirection may become measurable — profile before optimizing.
5. **Complexity for simple cases.** If you truly have only one shape type or one rendering target today, Bridge is over-engineering. The pattern pays for itself when both dimensions grow independently.

### Bridge vs. Adapter — A Common Confusion

Both patterns involve an interface that mediates between two types, but their intent and timing differ fundamentally:

| Dimension | Bridge | Adapter |
|-----------|--------|---------|
| Intent | Make two hierarchies vary independently (designed upfront) | Make an incompatible interface work (retrofitted after the fact) |
| Timing | Designed from the start with variation in mind | Applied to fix an existing mismatch |
| Metaphor | Two rails connected by a bridge — independent but linked | A socket adapter — forced fit between incompatible plugs |

### TypeScript-Specific Considerations

- **Abstract class vs. interface for Abstraction**: `Shape` is an abstract class (not an interface) because it carries state (`renderer`) and shared non-abstract behavior (`getBackendName()`). The Implementor side uses an interface because ConcreteImplementors need no shared state.
- **`withRenderer()` immutability**: Returning a new instance rather than mutating `this.renderer` keeps the pattern immutability-friendly and avoids aliasing bugs when multiple clients hold the same shape reference.
- **`ShapeDescriptor` type**: `(renderer: Renderer) => DrawFn` is the functional expression of the Bridge — the dependency on `Renderer` is explicit in the type, and the composition happens at function application time rather than at `new` time.
- **`readonly` on renderer field**: `protected readonly renderer` prevents subclasses from reassigning the backend directly — mutations go through `withRenderer()`, keeping intent explicit.

### Real-World Usage in the Wild

- **Java AWT/Swing**: `java.awt.Component` (Abstraction) delegates rendering to `ComponentPeer` (Implementor). Each platform (Windows, macOS, Linux) ships a concrete peer. Component hierarchy and platform hierarchy vary independently — textbook Bridge.
- **JDBC**: `Connection`, `Statement`, `ResultSet` are the abstraction; each database vendor ships a JDBC driver as the implementation. Application code never changes when switching databases.
- **React reconciler**: React separates the reconciler (component tree diffing — Abstraction) from the renderer (DOM, React Native, test renderer — Implementor). Adding `react-pdf` as a new renderer requires only implementing the renderer interface; the reconciler is untouched.
- **Three.js**: Defines a `Scene`/`Mesh` abstraction on top of `WebGLRenderer` and `SVGRenderer`. The same scene graph renders to different targets by swapping the renderer.
- **Winston / Pino logging**: A logger (abstraction: log at level, with metadata) is bridged to transports (implementation: console, file, HTTP). Adding a new transport doesn't touch the logger API.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Adapter | Similar structure, different intent | Adapter makes incompatible interfaces work after the fact. Bridge designs for independent variation from the start. |
| Abstract Factory | Complement — often used with | An Abstract Factory can create and configure a Bridge: the factory produces the correct Implementor for the current platform, injecting it into the Abstraction. |
| Strategy | Similar composition | Both use composition to delegate behavior. Bridge delegates platform-specific implementation; Strategy delegates interchangeable algorithms. Bridge has two class hierarchies; Strategy typically has one. |
| Decorator | Complement | Decorator adds responsibilities to a Shape without changing its interface. Bridge changes the rendering backend without changing the Shape's `draw()` interface. They compose cleanly. |
| Template Method | Contrast | Template Method uses inheritance to fix the algorithm skeleton and vary steps. Bridge uses composition to vary the entire implementation. Prefer Bridge when both the abstraction and implementation change frequently. |

### Key Design Insights

1. **The Bridge is the `renderer` field.** Everything else — the abstract base class, the concrete shapes, the concrete renderers — is scaffolding around that one composition relationship. The field is the pattern.
2. **The Implementor interface is intentionally primitive.** It expresses what the *platform* can do (`renderCircle`), not what *shapes* want to do. The RefinedAbstractions map shape geometry onto platform primitives — that mapping is the Abstraction's entire job.
3. **N+M vs N×M compounds with scale.** In a 3×3 scenario the gain is modest (6 vs 9). At 5×6 it is 11 vs 30. At 10×10 it is 20 vs 100. The pattern's value is proportional to the product of both dimension sizes.
4. **Common mistake — single-dimension variation**: If only the renderer varies but shapes are fixed, Strategy is the right pattern. If only shapes vary but the renderer is fixed, plain polymorphism suffices. Bridge is warranted only when *both* sides grow independently.
