# Builder

## Design Scenario (設計情境)

> **EN**: You are building a document export pipeline that must convert a single rich-text source into three output formats: plain ASCII text, a LaTeX document, and an interactive text widget. The parsing logic is identical for all three — only the assembly of the output differs. How do you design this so adding a fourth output format requires zero changes to the parser?
> **中文**: 你正在建立一個文件匯出管道，必須將同一份 RTF 原始碼轉換成三種輸出格式：純 ASCII 文字、LaTeX 文件和互動式文字元件。三者的解析邏輯完全相同，僅輸出的組裝方式不同。你如何設計，使新增第四種輸出格式時完全不需修改解析器？

---

## [R] Requirements Exploration

### Core Problem

A naive document exporter bakes the output format into the parser. Every time the format logic is invoked (`convertChar()`, `convertFont()`, `convertParagraph()`), it writes directly to a specific output structure. Adding a second output format means either duplicating the parser or cluttering it with conditionals:

```typescript
// Without Builder — format logic bleeds into parsing
function parseRTF(doc: string, format: 'ascii' | 'latex' | 'widget'): unknown {
  for (const token of tokenize(doc)) {
    if (format === 'ascii') { /* ... */ }
    else if (format === 'latex') { /* ... */ }
    else if (format === 'widget') { /* ... */ }
  }
}
```

Adding a fourth format (`'html'`) means reopening and retesting the parser. The GoF Builder pattern solves this by decoupling the parsing algorithm (the Director) from the assembly of the output (the ConcreteBuilder). The same Director calls `convertCharacter()`, `convertFontChange()`, and `convertParagraph()` on any Builder — each ConcreteBuilder accumulates those calls into a structurally different Product.

This is the defining characteristic the GoF emphasizes: **different ConcreteBuilders produce structurally different Products** from the same sequence of Director calls. `GetASCIIText()` returns a `string`. `GetTeXText()` returns a `TeXDocument`. `GetTextWidget()` returns a DOM node. There is no common Product supertype — the client knows which builder it configured, so it knows which product to retrieve.

### When to Use This Pattern
- The algorithm for creating a complex object should be independent of the parts that make up the object and how they are assembled
- The construction process must allow different representations for the object being constructed — each representation may have a different structure
- You want to isolate construction logic (parsing, traversal) from representation logic (formatting, rendering)
- The same step sequence (buildPart A, buildPart B, buildPart C) should be reusable across multiple builders that produce structurally different Products

### When NOT to Use It
- All configurations produce the same Product type — use a fluent options builder (a simpler variant) instead
- The object has only a few optional fields — a plain options object `{ url, method, headers? }` is simpler and has less indirection
- The construction process is not reusable — if only one ConcreteBuilder will ever exist, the Director adds no value
- Performance is critical — each build invocation allocates at least a builder and a director; measure before applying

---

## [A] Architecture

### Classification
- **Category**: Creational
- **Scope**: Object
- **Core principle**: Separate the construction algorithm (Director) from the representation assembly (Builder) — the same parsing pass produces structurally different outputs by swapping the ConcreteBuilder

### Structure

```
  ┌───────────────────────────┐
  │         Director          │
  │  (RTFReader / MazeGame)   │
  │───────────────────────────│
  │ - builder: Builder        │
  │───────────────────────────│
  │ + setBuilder(b): void     │
  │ + construct(): void       │  ◇────────────────────►
  └───────────────────────────┘                         │
                                               ┌────────────────────┐
                                               │  «interface»       │
                                               │  Builder           │
                                               │  (TextConverter)   │
                                               │────────────────────│
                                               │ + convertCharacter │
                                               │   (char): void     │
                                               │ + convertFontChange│
                                               │   (font): void     │
                                               │ + convertParagraph │
                                               │   (): void         │
                                               └────────────────────┘
                                                        △
                              ┌─────────────────────────┼────────────────────────┐
                              │                         │                        │
              ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────────────────┐
              │   ASCIIConverter      │  │    TeXConverter       │  │  TextWidgetConverter   │
              │  (ConcreteBuilder 1)  │  │  (ConcreteBuilder 2)  │  │  (ConcreteBuilder 3)   │
              │───────────────────────│  │───────────────────────│  │────────────────────────│
              │ + convertCharacter()  │  │ + convertCharacter()  │  │ + convertCharacter()   │
              │ + convertFontChange() │  │ + convertFontChange() │  │ + convertFontChange()  │
              │ + convertParagraph()  │  │ + convertParagraph()  │  │ + convertParagraph()   │
              │ + getASCIIText()      │  │ + getTeXText()        │  │ + getTextWidget()      │
              └──────────┬────────────┘  └──────────┬────────────┘  └───────────┬────────────┘
                         │                          │                            │
                         ▼                          ▼                            ▼
                   ┌───────────┐          ┌──────────────┐            ┌──────────────────┐
                   │ ASCIIText │          │  TeXDocument │            │   TextWidget     │
                   │ (Product) │          │   (Product)  │            │   (Product)      │
                   └───────────┘          └──────────────┘            └──────────────────┘
```

### Participants
| Role | Class (GoF example) | Description |
|------|---------------------|-------------|
| Builder | `TextConverter` | Declares the abstract interface for creating parts of a Product object — one method per token type the Director may encounter |
| ConcreteBuilder | `ASCIIConverter`, `TeXConverter`, `TextWidgetConverter` | Implements the Builder interface by accumulating state into a specific representation. Provides `GetResult()` (typed per builder) to retrieve the finished Product |
| Director | `RTFReader` | Constructs the object using the Builder interface. Knows the construction sequence (parse loop) but knows nothing about the Product's internal structure |
| Product | `ASCIIText`, `TeXText`, `TextWidget` | The complex object under construction. Products built by different ConcreteBuilders have so little in common they do not share a common interface |

### Collaborations

1. The client creates a ConcreteBuilder and passes it to the Director.
2. The Director calls `construct()`, which internally calls `buildPart()` methods on the builder for each step of the construction algorithm.
3. The builder handles each request, accumulating state into its internal representation.
4. The client retrieves the Product directly from the builder (`getASCIIText()`, `getTeXText()`, etc.) — not from the Director.

The interaction diagram:
```
aClient        aDirector        aConcreteBuilder
   │                │                  │
   │ new ConcreteBuilder               │
   │──────────────────────────────────►│
   │                │                  │
   │ new Director(aConcreteBuilder)    │
   │───────────────►│                  │
   │                │                  │
   │ construct()    │                  │
   │───────────────►│                  │
   │                │ buildPartA()     │
   │                │─────────────────►│
   │                │ buildPartB()     │
   │                │─────────────────►│
   │                │ buildPartC()     │
   │                │─────────────────►│
   │                │                  │
   │ getResult()    │                  │
   │──────────────────────────────────►│
   │◄──────────────────────────────────│ Product
```

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The Builder interface — one method per document token type
interface DocumentBuilder {
  convertCharacter(char: string): void;
  convertFontChange(font: FontSpec): void;
  convertParagraph(): void;
}

// FontSpec — passed to convertFontChange by the Director
interface FontSpec {
  family: string;
  sizePt: number;
  bold: boolean;
  italic: boolean;
}

// ASCIIConverter Product — a flat string
type ASCIIText = string;

// TeXConverter Product — a structured document object
interface TeXDocument {
  preamble: string;
  body: string;
  packages: string[];
}

// TextWidgetConverter Product — a DOM-like node tree
interface TextWidgetNode {
  type: 'root' | 'paragraph' | 'span';
  children: TextWidgetNode[];
  text?: string;
  style?: Partial<CSSStyleDeclaration>;
}
```

### Type Relationships
- `DocumentBuilder` is the **interface** — declares the step protocol, no implementation
- `ASCIIConverter`, `TeXConverter`, `TextWidgetConverter` each **implement** `DocumentBuilder` independently
- Products (`ASCIIText`, `TeXDocument`, `TextWidgetNode`) share **no common type** — the client knows which builder it configured and retrieves the typed product directly
- `RTFReader` (Director) **composes** a `DocumentBuilder` reference — it never depends on the concrete type

---

## [I] Interface Definition

### Public API

```typescript
// Usage: configure the Director with the desired ConcreteBuilder
const asciiConverter = new ASCIIConverter();
const reader = new RTFReader(asciiConverter);
reader.parseRTF(rtfSource);
const plainText: string = asciiConverter.getASCIIText();

// Swap the builder — Director is unchanged
const texConverter = new TeXConverter();
reader.setBuilder(texConverter);
reader.parseRTF(rtfSource);
const texDoc: TeXDocument = texConverter.getTeXText();

// Functional variant — each step call is a pure transformation
const result = buildDocument(rtfSource, asciiStrategy);
```

### Extension Points

To add a new output format (e.g., HTML), implement `DocumentBuilder`:

```typescript
class HTMLConverter implements DocumentBuilder {
  private html = '';

  convertCharacter(char: string): void {
    this.html += char === '<' ? '&lt;' : char === '>' ? '&gt;' : char;
  }
  convertFontChange(font: FontSpec): void {
    const style = font.bold ? 'font-weight:bold;' : '';
    this.html += `<span style="${style}">`;
  }
  convertParagraph(): void {
    this.html += '</p><p>';
  }
  getHTMLText(): string {
    return `<p>${this.html}</p>`;
  }
}

// The Director (RTFReader) and all other builders remain unchanged
```

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF Builder, pp. 106–107 (actual PDF pp. 143–144):

1. **It lets you vary a product's internal representation.** The Builder object provides the Director with an abstract interface for constructing the product. The interface lets the builder hide the representation and internal structure of the product. To change the product's internal representation, define a new kind of builder.
2. **It isolates code for construction and representation.** The Builder pattern improves modularity by encapsulating the way a complex object is constructed and represented. Clients needn't know anything about the classes that define the product's internal structure; such classes don't appear in Builder's interface. Each ConcreteBuilder contains all the code to create and assemble a particular kind of product — the code is written once; then different Directors can reuse it.
3. **It gives you finer control over the construction process.** Unlike creational patterns that construct products in one shot, the Builder pattern constructs the product step by step under the Director's control. Only when the product is finished does the Director retrieve it from the builder. Hence the Builder interface reflects the process of constructing the product more than other creational patterns.

### TypeScript-Specific Considerations

- **No shared Product interface**: The GoF explicitly states products built by different ConcreteBuilders have so little in common that a common parent class is rarely worth it. In TypeScript, `getASCIIText(): string` and `getTeXText(): TeXDocument` have different return types — embrace this with typed retrieval methods on each ConcreteBuilder class (not on the Builder interface).
- **Functional variant**: The Builder pattern's step-accumulation can be expressed as a function that takes a "build strategy" (an object of converter functions) and returns the assembled Product. This composes well with TypeScript generics: `buildDocument<T>(source, strategy: BuildStrategy<T>): T`.
- **Empty methods as default**: The GoF notes that in C++, build methods are intentionally not pure virtual — they default to no-ops. In TypeScript, use a default no-op abstract base class so ConcreteBuilders only override the steps they care about. An `ASCIIConverter` ignores `convertFontChange()` entirely.
- **Reset between builds**: If the Director calls `construct()` multiple times, the builder may need a `reset()` method to clear accumulated state. Alternatively, create a new builder instance per build cycle.

### Real-World Usage in the Wild

- **`@babel/parser` + visitors**: Babel's AST builder is a Director. Different visitors (ConcreteBuilders) accumulate nodes into different representations — one builds a type-annotated AST, another builds a source-map, a third builds a minified output — all from the same parse traversal.
- **SQL query builders (`kysely`, `knex`, `drizzle`)**: `db.selectFrom('users').where(...).select([...]).limit(10)` — each chained call is a `buildPart()`. `execute()` is `getResult()`. Different "dialects" (PostgreSQL, MySQL, SQLite) are ConcreteBuilders; the query construction logic is the Director.
- **`OkHttp` `Request.Builder` (Android/JVM)**: The canonical production Builder example. `Request.Builder().url(url).method("POST", body).header("Accept", "json").build()` — used in hundreds of millions of Android apps. The `.build()` call corresponds to GoF's `GetResult()`.
- **React's test renderer vs. DOM renderer**: When React traverses a component tree (Director), it dispatches lifecycle calls to either the DOM renderer or the test renderer (two ConcreteBuilders). The output types are different — a real DOM tree vs. a JSON snapshot — but the traversal algorithm is identical.
- **`webpack` module graph builder**: webpack's `Compiler` acts as Director, traversing the module dependency graph. Different `OutputPlugin` implementations are ConcreteBuilders that assemble the same traversal into different bundle formats (ESM chunks, CommonJS, IIFE).

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Abstract Factory | similar structure, different intent | Abstract Factory also constructs complex objects but emphasizes *families* of related products. Builder focuses on constructing a *single complex object step by step*. Builder returns the product as a final step; Abstract Factory returns it immediately. |
| Composite | often used with | A Composite is what the builder often builds. Each `buildPart()` call adds a node to the tree; `getResult()` returns the assembled Composite. AST builders, DOM builders, and query builders all combine Builder with Composite. |
| Factory Method | related | Factory Method creates objects in a single call. Builder accumulates state across multiple calls. Use Factory Method to select which ConcreteBuilder to supply to the Director. |

### Key Design Insights

1. **The Director does not retrieve the Product — the client does.** After calling `director.construct()`, the client calls `builder.getASCIIText()` (or whichever typed retrieval method). The Director never touches the Product. This is why Products need not share a common interface — the client already knows which builder type it created.
2. **ConcreteBuilders produce structurally different Products.** This is the most important GoF insight. In the HTTP request variant (one ConcreteBuilder, one Product type), the pattern degenerates into a fluent builder. The full power emerges when multiple ConcreteBuilders each assemble the same Director step calls into fundamentally different representations.
3. **Empty methods as opt-in participation.** An `ASCIIConverter` ignores font changes — that step is a no-op. The Builder interface must cover all possible steps; each ConcreteBuilder only implements the steps relevant to its representation. This is the GoF's "operations do nothing by default" rule.
4. **Common mistake: conflating Builder with fluent/options builders.** `new Request().setUrl().setMethod().build()` is often called "the Builder pattern" but it is actually the *telescoping constructor* fix using method chaining. True GoF Builder requires a Director that drives the construction and multiple ConcreteBuilders that produce different Products.
