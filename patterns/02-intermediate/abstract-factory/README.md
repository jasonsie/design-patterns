# Abstract Factory

## Design Scenario (設計情境)

> **EN**: You're building a cross-platform UI toolkit where each OS (macOS, Windows, Linux) needs its own Button, TextField, and Dialog components. The app code should be able to create a full suite of components without knowing which OS is running. How do you design this?
>
> **中文**: 你正在建立一個跨平台 UI 工具套件，每個 OS（macOS、Windows、Linux）需要自己的 Button、TextField 和 Dialog 元件。應用程式程式碼不應知道在哪個 OS 上執行。你如何設計？

---

## [R] Requirements Exploration

### Core Problem

Without this pattern, application code accumulates OS conditionals everywhere: `if (os === 'macos') { new MacButton() } else if (os === 'windows') { new WinButton() }`. The problem worsens as the product family grows — adding a Dialog means finding every file that creates UI components and adding another branch. Even worse, you can accidentally mix products: a macOS Button with a Windows Dialog — a combination that is visually incoherent and potentially broken.

The core tension is this: what **varies** is the entire family of products (all macOS components together, all Windows components together), and what must remain **stable** is the application code that uses those products. Abstract Factory solves this by treating the family as a unit. You inject one factory object that can create any product in the family. The application never imports a concrete product class — it only calls factory methods. Switching OS means swapping one factory object; all products produced are guaranteed to be from the same family.

### When to Use This Pattern

- You need to create families of related or dependent objects that must be used together — mixing products from different families is a bug
- You want to isolate client code from the concrete classes of products it uses — clients depend on interfaces, not implementations
- You need to enforce consistency across a product family — if you create a macOS Button, you must also create a macOS TextField and Dialog
- A system must be configured with one of multiple families of products and you want to make that choice swappable at runtime or configuration time

### When NOT to Use It

- You only have one product type that varies — Factory Method is simpler and sufficient
- Products don't form coherent families — if Button and Dialog have no meaningful relationship, separate creational strategies work better
- The product interface is unstable and frequently gains new methods — Abstract Factory requires updating all concrete factories every time the abstract factory interface changes (adding a new product type is expensive)
- You only have one platform/family and no plans to add more — the added abstraction layers provide no value

---

## [A] Architecture

### Classification

- **Category**: Creational
- **Scope**: Object (uses composition — the factory is injected, not subclassed)
- **Core principle**: "Program to an interface, not an implementation" — client code only depends on AbstractFactory and AbstractProduct interfaces; zero references to concrete classes

### Structure

```
         «interface»                           «interface»
        AbstractUIFactory                       Button
        ──────────────────                    ──────────────────
        + createButton(): Button              + render(): string
        + createTextField(): TextField        + onClick(): void
        + createDialog(): Dialog
                △                              «interface»
       ┌────────┼────────┐                    TextField
       │        │        │                    ──────────────────
 MacOSUI   WindowsUI  LinuxUI                 + render(): string
 Factory    Factory   Factory                 + getValue(): string
                                              + onInput(): void
  Each factory creates its own
  family of products:                         «interface»
  MacOSButton, MacOSTextField,               Dialog
  MacOSDialog, etc.                          ──────────────────
                                             + render(): string
       Client                               + open(): void
       ────────────────────                 + close(): void
       - factory: AbstractUIFactory
       + buildUI(): void
         calls factory.createButton()
               factory.createTextField()
               factory.createDialog()
         — never calls new MacOSButton()
```

### Participants

| Role | Name in Example | Responsibility |
|------|----------------|----------------|
| AbstractFactory | `AbstractUIFactory` | Declares creation methods for each product type in the family. The stable interface the client depends on. |
| ConcreteFactory | `MacOSUIFactory`, `WindowsUIFactory`, `LinuxUIFactory` | Implements the creation methods to return products from one specific family. Guarantees product consistency. |
| AbstractProduct | `Button`, `TextField`, `Dialog` | Interfaces for each product type. What the client works with. |
| ConcreteProduct | `MacOSButton`, `WinButton`, `LinuxButton`, etc. | Platform-specific implementations. Each class is only referenced by its ConcreteFactory. |
| Client | `Application` | Uses only AbstractFactory and AbstractProduct interfaces. Receives its factory via constructor injection. |

### Collaborations

At startup, the application receives a concrete factory (e.g., `MacOSUIFactory`) and stores it. When the application needs UI components, it calls `factory.createButton()`, `factory.createTextField()`, `factory.createDialog()`. Each call returns a concrete product from the same family (all macOS). The application then calls methods on these products — `button.render()`, `dialog.open()` — without knowing which OS implementation is behind them. The factory makes cross-family mixing structurally impossible.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// AbstractProduct interfaces — what the client works with
interface Button {
  readonly os: OS;
  render(): string;
  onClick(): void;
}

interface TextField {
  readonly os: OS;
  render(): string;
  getValue(): string;
  onInput(value: string): void;
}

interface Dialog {
  readonly os: OS;
  render(): string;
  open(title: string, message: string): void;
  close(): void;
}

// AbstractFactory — the stable creation interface
interface AbstractUIFactory {
  readonly targetOS: OS;
  createButton(): Button;
  createTextField(): TextField;
  createDialog(): Dialog;
}

// ConcreteFactory — one per OS family
class MacOSUIFactory implements AbstractUIFactory {
  readonly targetOS = OS.macOS;
  createButton(): Button     { return new MacOSButton(); }
  createTextField(): TextField { return new MacOSTextField(); }
  createDialog(): Dialog     { return new MacOSDialog(); }
}
```

### Type Relationships

- `Button`, `TextField`, `Dialog` (interfaces) ← implemented by 3 concrete classes each (macOS, Windows, Linux variants)
- `AbstractUIFactory` (interface) ← implemented by `MacOSUIFactory`, `WindowsUIFactory`, `LinuxUIFactory`
- Each `ConcreteFactory` composes `ConcreteProduct` classes via its factory methods
- `Application` (client) depends only on `AbstractUIFactory`, `Button`, `TextField`, `Dialog` — zero imports of concrete product or factory classes

---

## [I] Interface Definition

### Public API

```typescript
// Client code — no OS-specific class names appear here
function createApplication(factory: AbstractUIFactory): Application {
  return new Application(factory); // inject the family
}

// Usage is identical regardless of OS
const macApp = createApplication(new MacOSUIFactory());
const winApp = createApplication(new WindowsUIFactory());
const nixApp = createApplication(new LinuxUIFactory());

macApp.buildUI();  // creates MacOSButton, MacOSTextField, MacOSDialog
winApp.buildUI();  // creates WinButton,   WinTextField,   WinDialog
nixApp.buildUI();  // creates LinuxButton, LinuxTextField, LinuxDialog

// Products are used through interfaces — same code for all
macApp.clickButton();   // → MacOSButton.onClick()
winApp.clickButton();   // → WinButton.onClick()
```

### Extension Points

To add a new platform (e.g., Android):

1. Create `AndroidButton implements Button`, `AndroidTextField implements TextField`, `AndroidDialog implements Dialog` — three new files, zero changes to existing ones
2. Create `AndroidUIFactory implements AbstractUIFactory` — three factory methods returning the Android products
3. Pass `new AndroidUIFactory()` where a factory is expected — no client code changes

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

1. **It isolates concrete classes.** The Abstract Factory pattern helps you control the classes of objects that an application creates. Because a factory encapsulates the responsibility and the process of creating product objects, it isolates clients from implementation classes. Clients manipulate instances through their abstract interfaces.

2. **It makes exchanging product families easy.** The class of a concrete factory appears only once in an application — where it's instantiated. This makes it easy to change the concrete factory an application uses. It can use different product configurations simply by changing the concrete factory.

3. **It promotes consistency among products.** When product objects in a family are designed to work together, it's important that an application use objects from only one family at a time. AbstractFactory makes this easy to enforce.

4. **Supporting new kinds of products is difficult.** Extending abstract factories to produce new kinds of Products isn't easy. That's because the AbstractFactory interface fixes the set of products that can be created. Supporting new kinds of products requires extending the factory interface, which involves changing the AbstractFactory class and all of its subclasses.

### TypeScript-Specific Considerations

- **Interface-based AbstractFactory is idiomatic.** Unlike the GoF C++ version (which uses virtual methods on an abstract class), TypeScript's structural typing lets you define `AbstractUIFactory` as a pure `interface`. Any object that has the right shape satisfies the contract — no inheritance required.
- **Generic factories for type safety.** You can parameterize the factory: `interface Factory<T extends ProductFamily>` to get compile-time guarantees that all products come from the same family, though in practice the interface approach is usually sufficient.
- **Functional variant with factory objects.** Instead of classes, you can represent a factory as a plain object literal: `const macFactory: AbstractUIFactory = { targetOS: OS.macOS, createButton: () => new MacOSButton(), ... }`. This is idiomatic TypeScript when factory logic is thin.
- **Discriminated unions for product types.** TypeScript's union types let you use `os: OS` as a discriminant — `if (button.os === OS.macOS)` is fully type-safe and narrows the concrete type.

### Real-World Usage in the Wild

- **React / React Native**: `Platform.select()` and platform-specific file suffixes (`.ios.ts`, `.android.ts`) are a module-level Abstract Factory. The bundler selects the right product family at build time. `StyleSheet.create()` similarly abstracts over platform rendering targets.
- **Material UI / Ant Design themes**: The `ThemeProvider` and theme tokens constitute an Abstract Factory — swapping the theme object swaps the entire visual family (colors, typography, spacing, component shapes) while all component APIs stay identical.
- **NestJS / TypeORM database drivers**: `DataSource` is configured with one driver (Postgres, MySQL, SQLite) and produces `QueryBuilder`, `Connection`, `Migration` objects that are all consistent with that driver — an Abstract Factory for database objects.
- **AWS SDK v3**: `@aws-sdk/client-s3` uses factory-like patterns per region/endpoint — you configure one `S3Client` and it produces signers, serializers, and deserializers that are all consistent with the target endpoint.
- **Jest / Vitest mock factories**: `vi.mock()` and `jest.mock()` replace an entire module's export family with consistent test doubles — a runtime Abstract Factory swap.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Factory Method | Implements using | Abstract Factory methods are often implemented as Factory Methods internally. Abstract Factory is object-scope (inject a factory); Factory Method is class-scope (subclass a creator). When you only have one product, Factory Method suffices. |
| Singleton | Often used with | The concrete factory is often a Singleton — there's no reason to have more than one `MacOSUIFactory`. The factory's state (config) is set once at startup. |
| Prototype | Alternative | Instead of each factory method calling `new ConcreteProduct()`, the factory can hold a prototype instance and clone it. Useful when the product hierarchy is deep or initialization is expensive. |

### Key Design Insights

1. **Abstract Factory is the "families" upgrade to Factory Method.** If Factory Method solves "which one product to create", Abstract Factory solves "which family of products to create together." The moment you catch yourself writing `if (os === 'macos') { new MacButton(); new MacTextField() }` in multiple places, you need Abstract Factory — the family should be encapsulated in one object.

2. **The factory object IS the configuration.** The biggest practical insight is that injecting a factory is equivalent to injecting a platform/theme/environment configuration — but type-safe and extensible. You don't pass `os: string` and switch inside methods; you pass a factory that embodies that OS. This is why Abstract Factory plays well with dependency injection containers.

3. **The hardest constraint: adding a new product type is expensive.** If you add a `Tooltip` product to `AbstractUIFactory`, you must update every concrete factory. This is the "interface rigidity" cost. Design your product family carefully upfront. A practical mitigation: use default implementations in a base class for new product types, so only the factories that care need to override.
