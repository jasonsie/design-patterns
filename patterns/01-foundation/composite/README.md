# Composite

## Design Scenario (設計情境)

> **EN**: Your e-commerce cart can contain individual products and product bundles. Bundles can contain other bundles. The cart needs to calculate total price, apply discounts, and render the UI tree uniformly regardless of nesting depth. How would you model this?
>
> **中文**: 你的電商購物車可以包含單個商品和商品套裝，套裝還可以包含其他套裝。購物車需要計算總價、套用折扣，並均勻地渲染 UI 樹，不管嵌套深度如何。你會如何建模？

---

## [R] Requirements Exploration

### Core Problem

The problem arises when a system has a part-whole hierarchy: some elements are indivisible leaves (a Product), and some are containers of other elements (a Bundle). Without a pattern, you end up writing logic like `if (item.type === 'bundle') { for (child of item.children) { ... } }` — branching that must be duplicated everywhere you process the tree and that breaks the moment you add a third node type.

What varies is the structure — whether a node has children or not. What should stay stable is the client code (CartService, the renderer) that processes nodes. Composite resolves this by giving leaves and composites the same interface. A `Bundle.getFinalPrice()` call looks identical to a `Product.getFinalPrice()` call from the client's perspective, even though one traverses a tree recursively and the other returns a scalar.

### When to Use This Pattern

- You have a tree structure where leaf nodes and container nodes must be treated uniformly by client code
- The nesting depth is variable or unknown at compile time
- You want recursive operations (sum, search, render) to "just work" at any depth without the caller managing the recursion
- You're building any hierarchical UI (DOM-like trees, CMS page sections, org charts, file systems, scene graphs)

### When NOT to Use It

- When there is no genuine tree structure — forced hierarchies add complexity without benefit
- When leaf operations differ so significantly from composite operations that a uniform interface becomes a leaky abstraction
- When you need type-safe add/remove at the interface level and are unwilling to downcast (use the SAFE variant or discriminated unions instead)

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Treat individual objects and compositions of objects uniformly — model part-whole hierarchies with a common interface

### Structure

```
         «interface»
         CartItem
         ─────────────────────────────────
         + id: string
         + name: string
         + kind: 'product' | 'bundle'
         + getBasePrice(): Price
         + getFinalPrice(): Price
         + renderUI(depth): string
         + getChildren(): CartItem[]
              △
     ┌────────┴────────────┐
     │                     │
  Product               Bundle
  ────────────          ──────────────────────────
  - basePrice           - items: CartItem[]
  - discount?           - discount?
                        + add(item): this
  getBasePrice()        + remove(id): void
  ↓ own price           + getProductCount(): number

  getFinalPrice()       getBasePrice()
  ↓ price × rate        ↓ Σ children.getBasePrice()

                        getFinalPrice()
                        ↓ Σ children.getFinalPrice() × rate

  renderUI()            renderUI()
  ↓ leaf line           ↓ header + recurse children
```

### Participants

| Role | GoF Name | Description |
|------|----------|-------------|
| `CartItem` | Component | Declares the uniform interface for both leaf and composite nodes |
| `Product` | Leaf | A single product — terminal node with no children, base-case for all recursive operations |
| `Bundle` | Composite | A product bundle — container node that delegates to its children and applies a bundle-level discount on top |
| `CartService` | Client | Operates only against CartItem — never knows whether it's holding a leaf or composite |

### Collaborations

At runtime, `CartService.getSummary()` calls `item.getFinalPrice()` on each top-level item. If that item is a `Product`, it returns its own price. If it's a `Bundle`, `Bundle.getFinalPrice()` iterates over its children, calling `child.getFinalPrice()` on each — which may itself be another `Bundle`, and so on, recursively. The recursion unwinds bottom-up, each composite summing its children's results and applying its own discount. The call chain is driven by the data structure, not the client.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Component — the stable interface clients depend on
interface CartItem {
  readonly id: string;
  readonly name: string;
  readonly kind: 'product' | 'bundle'; // discriminant for narrowing
  getBasePrice(): Price;
  getFinalPrice(): Price;
  renderUI(depth: number): string;
  getChildren(): readonly CartItem[];
}

// Leaf — no children, concrete price
class Product implements CartItem {
  readonly kind = 'product';
  getFinalPrice(): Price { return this.basePrice * (this.discount?.rate ?? 1); }
  getChildren(): readonly CartItem[] { return []; }
}

// Composite — delegates to children, adds bundle discount
class Bundle implements CartItem {
  readonly kind = 'bundle';
  getFinalPrice(): Price {
    const childrenTotal = this.items.reduce((sum, c) => sum + c.getFinalPrice(), 0);
    return Math.round(childrenTotal * (this.discount?.rate ?? 1));
  }
  getChildren(): readonly CartItem[] { return [...this.items]; }
}
```

### Type Relationships

- `Product` implements `CartItem` (leaf — no children)
- `Bundle` implements `CartItem` (composite — aggregates `CartItem[]`)
- `CartService` depends only on `CartItem` — never on `Product` or `Bundle`
- `Bundle` composes `CartItem[]` — enabling self-referential nesting (Bundle contains Bundle)

---

## [I] Interface Definition

### Public API

```typescript
// Client code — never imports Product or Bundle
import type { CartItem } from './types';

const cart = new CartService('TWD');
cart.addItem(typescriptCourse);   // Product leaf
cart.addItem(reactBundle);        // Bundle composite (3 courses inside)
cart.addItem(ultimatePack);       // Bundle containing bundles (3 levels deep)

// Same call, regardless of how deeply nested the items are
const summary = cart.getSummary();
// → { basePrice: 1549700, finalPrice: 1178772, totalSavings: 370928, ... }

// Rendering the full tree — uniform recursive call
console.log(renderTree(cart.getItems()));
// ▸ Ultimate Full-Stack Developer Pack [Extra 10% off] — $10,709 (save $1,190)
//     • TypeScript Masterclass — $1,999
//     ▸ React Complete Bundle [20% off bundle] — $2,558 (save $640)
//         • React Fundamentals — $999
//         • Advanced React Patterns — $1,299
//         • Redux & State Management — $899
//     ▸ Backend Engineering Bundle [15% off bundle] — ...
```

### Extension Points

To add a new CartItem type (e.g., `Subscription` or `GiftCard`):

1. Implement `CartItem` — provide `getBasePrice()`, `getFinalPrice()`, `renderUI()`, `getChildren()`
2. Add it to the cart with `cart.addItem(new Subscription(...))`
3. **Zero changes** to `CartService`, `CartService.getSummary()`, or the rendering utilities

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF §7.3 (Composite):

1. **Defines class hierarchies of primitive and composite objects.** Wherever client code expects a primitive, it can also take a composite — creating a recursive structure that can be arbitrarily complex.

2. **Makes the client simple.** Clients can treat composite structures and individual objects uniformly. Clients normally don't know whether they're dealing with a leaf or a composite, and that simplifies client code.

3. **Makes it easier to add new kinds of components.** New Leaf or Composite subclasses work automatically with existing structures and client code. Clients don't have to be changed for new component classes.

4. **Can make your design overly general.** The disadvantage of making it easy to add new components is that it makes it harder to restrict the components of a composite. Sometimes you want a composite to have only certain components. With Composite, you can't rely on the type system to enforce those constraints.

### Transparency vs Safety Trade-off

GoF §7.3.1 identifies a fundamental tension in where to declare `add`, `remove`, and `getChildren`:

| Approach | Where declared | Benefit | Cost |
|----------|---------------|---------|------|
| **Transparent** | On `Component` interface | Uniform interface — clients never need to downcast | Leaf must stub child operations (throws at runtime) |
| **Safe** | Only on `Composite` | Compile-time safety — Leaf has no meaningless methods | Clients must narrow/downcast to modify the tree |

**TypeScript resolution**: Use a discriminated union (`kind: 'product' | 'bundle'`) to narrow safely. Read operations (price, render) use the Component interface uniformly. Write operations (add/remove) narrow to Bundle first. This achieves both safety and uniformity without the C++ compromise.

```typescript
// Safe: won't compile without narrowing
if (item.kind === 'bundle') {
  item.add(newProduct); // only Bundle has add()
}

// Transparent: works on any CartItem without narrowing
const price = item.getFinalPrice(); // works on both
```

### TypeScript-Specific Considerations

- **Discriminated unions** eliminate the transparency-vs-safety dilemma. The `kind` field lets TypeScript narrow `CartItem` to `Product` or `Bundle` without unsafe casts.
- **Functional variant**: replace the class hierarchy with `type FsNode = FsFile | FsDir` and pure recursive functions (`fsGetSize(node)`, `fsRenderTree(node)`). Especially clean for read-only trees (rendering, calculation).
- **Immutable trees**: the functional variant uses `addChild(dir, child): FsDir` returning a new object — safe for React state, Redux stores, and any immutable architecture.
- **Generic Composite**: `interface TreeNode<T> { value: T; children: TreeNode<T>[] }` for domain-agnostic tree utilities.

### Real-World Usage in the Wild

- **React / Virtual DOM**: Every React element tree is a Composite. `React.createElement()` returns a node that may be a leaf (text, input) or composite (div, component). The renderer traverses uniformly via `props.children`.
- **HTML DOM**: `Node` is the Component. `Text` is the Leaf. `Element` is the Composite. `element.childNodes` is the children collection. Every DOM traversal algorithm uses this pattern.
- **Webpack / Rollup module graph**: `Module` (Leaf) and `Chunk` (Composite) both implement size/dependency resolution interfaces. The bundler traverses the graph uniformly.
- **NestJS module system**: `@Module()` decorators compose modules that can contain other modules. The framework resolves the dependency tree recursively.
- **Jest / Vitest test runner**: `describe()` is a Composite. `it()` is a Leaf. Both implement the test node interface. The runner traverses the tree to collect and execute tests.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Iterator | often used with | Used to traverse Composite structures without exposing the internal list; use an Iterator to walk the tree |
| Visitor | often used with | Define new operations on Composite structures (e.g., `calculateTax`, `serialize`) without modifying the node classes |
| Builder | complement to | Often used to construct complex Composite structures; the Builder hides the assembly logic |
| Decorator | similar structure, different intent | Both are recursive compositions; Decorator always wraps exactly ONE child and adds behavior; Composite has multiple children and focuses on uniformity |
| Flyweight | complement to | Can share Leaf nodes across Composites to reduce memory when many identical leaves exist (e.g., identical products in multiple bundles) |
| Chain of Responsibility | similar structure | Both use recursive delegation; CoR passes a request along a linear chain until handled; Composite delegates to ALL children |

### Key Design Insights

1. **Recursion is the pattern's engine.** The power of Composite is not the interface — it's that Composite.operation() delegates to children.operation(), which may delegate to grandchildren, etc. The client never manages the recursion.

2. **The discriminant (`kind` field) is a TypeScript-era addition.** GoF (C++/Smalltalk) relied on dynamic dispatch and runtime type checks. TypeScript's discriminated unions give you the same narrowing with compile-time safety — use them.

3. **Don't confuse transparency with uniformity.** You can achieve the pattern's core goal (uniform client code) without the transparent design's downside (meaningless Leaf stubs). Put only read operations on the Component interface; put write operations (add/remove) only on Composite. Clients doing traversal use the interface; clients building the tree use the concrete type.
