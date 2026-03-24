# Factory Method

## Design Scenario (設計情境)

> **EN**: You're building a notification service that sends via Email, SMS, and push. Each channel has a different SDK, payload format, and retry policy. The business logic that triggers notifications should be completely decoupled from which channel is used. Design it.
>
> **中文**: 你正在建立一個通知服務，支援 Email、SMS 和推播，每種管道有不同的 SDK、payload 格式和重試策略。觸發通知的業務邏輯應完全解耦於管道的選擇。請設計之。

---

## [R] Requirements Exploration

### Core Problem

Without a pattern, business logic accumulates platform conditionals: `if (platform === 'ios') { APNs code } else if (platform === 'android') { FCM code }`. Every time a new delivery channel is added, you must find and modify every file that contains these branches. The sending logic, the validation logic, and the retry logic all diverge. Tests require mocking three different SDKs.

The GoF diagnosis: a framework or application knows *when* to create an object but not *what kind* to create. The `Application` class knows when a new `Document` should be opened, but it cannot know which subclass of `Document` to instantiate — that knowledge belongs to the concrete subclass `MyApplication`. Factory Method solves this dilemma: the abstract `Creator` declares the factory method but leaves the instantiation decision to concrete subclasses.

The core tension is this: what **varies** is the object being created (which notification SDK to instantiate, which payload to build), and what should remain **stable** is the business logic that uses it (validate, send, broadcast, schedule). Factory Method separates the creation decision (which subclass to instantiate) from the usage logic (the template methods in the abstract Creator). The Creator's template methods call `createNotification()` — an abstract hook — without ever knowing which concrete class it returns.

### When to Use This Pattern

- A class cannot anticipate the class of objects it must create — the "what to create" decision belongs to subclasses
- You want subclasses to specify the objects they create, while inheriting the business logic that uses those objects
- Classes delegate responsibility to one of several helper subclasses, and you want to localize the knowledge of which helper subclass is the delegate
- You have a family of Creator subclasses, each differing only in which product they create

### When NOT to Use It

- There is only one product type — just instantiate it directly; the indirection adds no value
- The variation is in behavior, not in the object being created — use Strategy instead
- You need to swap implementations at runtime without subclassing — use Abstract Factory with a registry, or inject a factory function
- The "creating" code is a simple one-liner and the Creator has no template methods worth sharing — the overhead of the class hierarchy is not justified

---

## [A] Architecture

### Classification

- **Category**: Creational
- **Scope**: Class (uses inheritance, not composition — this is the "Class scope" distinction that separates it from Abstract Factory, which is Object scope)
- **Core principle**: "Define an interface for creating an object, but let subclasses decide which class to instantiate" — defers instantiation to subclasses via inheritance

### Structure

```
«abstract»
Creator
────────────────────────────────
+ factoryMethod(): Product          ← abstract — subclasses override this
+ anOperation(): void               ← template method — calls factoryMethod()
         △
┌────────┴────────────┐
│                     │
ConcreteCreator1    ConcreteCreator2
────────────────    ────────────────
+ factoryMethod()   + factoryMethod()
    │                   │
    └──────┬────────────┘
           ▼
      «interface»
      Product
      ────────────────
      + operation(): void

    ConcreteProduct1   ConcreteProduct2
    ────────────────   ────────────────
    + operation()      + operation()

In the notification domain:

«abstract»
NotificationCreator
───────────────────────────────────────────
+ createNotification(): Notification       ← Factory Method (abstract)
+ sendTo(token, payload): Result           ← Template Method
+ broadcast(tokens, payload): Result[]     ← Template Method
+ validatePayload(payload): ValidationResult
         △
┌────────┼────────────┐
│        │            │
IOSCreator  AndroidCreator  WebCreator
──────────  ──────────────  ──────────
+ createNotification()   (each overrides; returns its platform's product)

    ↓              ↓            ↓
IOSNotification  AndroidNotification  WebNotification
        └───────────────┴──────────────┘
                   «interface»
                   Notification
                   ─────────────────────────────────
                   + send(token, payload): Result
                   + validate(payload): ValidationResult
```

### Participants

| Role | GoF Name | Example Name | Responsibility |
|------|----------|--------------|----------------|
| Product | Product | `Notification` | Defines the interface of objects the factory method creates. The Creator's template methods depend only on this interface. |
| ConcreteProduct | ConcreteProduct | `IOSNotification`, `AndroidNotification`, `WebNotification` | Implements the Product interface. Each encapsulates platform-specific SDK, auth, payload format, and error codes. |
| Creator | Creator | `NotificationCreator` | Declares the factory method `createNotification()` which returns a Product. May also define template methods (`sendTo`, `broadcast`, `validatePayload`) that call the factory method. May provide a default implementation of the factory method. |
| ConcreteCreator | ConcreteCreator | `IOSCreator`, `AndroidCreator`, `WebCreator` | Overrides the factory method to return an instance of the appropriate ConcreteProduct. Holds platform-specific configuration needed to construct its product. |

### Collaborations

Creator relies on its subclasses to define the factory method so that it returns an instance of the appropriate ConcreteProduct.

At runtime, the client (e.g., `NotificationService`) holds a reference to the abstract `NotificationCreator`. It calls `creator.sendTo(token, payload)`. Inside `sendTo()`, the Creator calls `this.createNotification()` — which dispatches via inheritance to the ConcreteCreator's override, returning the appropriate ConcreteProduct. The Creator then calls `notification.send(token, payload)` on the result. The client never references any concrete class.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Product interface — all platform notifications implement this
interface Notification {
  readonly platform: 'ios' | 'android' | 'web';
  send(recipientToken: string, payload: NotificationPayload): Promise<NotificationResult>;
  validate(payload: NotificationPayload): ValidationResult;
}

// Abstract Creator — declares the factory method + template methods
abstract class NotificationCreator {
  // THE factory method — the one abstract hook subclasses must override
  abstract createNotification(): Notification;

  // Template methods: written once, work for all platforms
  async sendTo(token: string, payload: NotificationPayload): Promise<NotificationResult> {
    const notification = this.createNotification(); // factory method call
    return notification.send(token, payload);
  }

  async broadcast(tokens: string[], payload: NotificationPayload): Promise<NotificationResult[]> {
    const notification = this.createNotification();
    return Promise.all(tokens.map(t => notification.send(t, payload)));
  }

  validatePayload(payload: NotificationPayload): ValidationResult {
    return this.createNotification().validate(payload);
  }
}

// ConcreteCreator — one override, one platform
class IOSCreator extends NotificationCreator {
  constructor(private readonly bundleId: string, private readonly teamId: string) { super(); }
  createNotification(): Notification { return new IOSNotification(this.bundleId, this.teamId); }
}
```

### Type Relationships

- `Notification` (interface) ← implemented by `IOSNotification`, `AndroidNotification`, `WebNotification`
- `NotificationCreator` (abstract class) ← extended by `IOSCreator`, `AndroidCreator`, `WebCreator`
- `NotificationCreator` uses `Notification` via the factory method's return type — but does not hold a `Notification` field (it creates one per method call)
- Client code depends only on `NotificationCreator` and `Notification` — zero imports of concrete classes in the business layer

---

## [I] Interface Definition

### Public API

```typescript
// Client code — no concrete class names appear here
const service = new NotificationService({
  [Platform.iOS]:     new IOSCreator(bundleId, teamId),
  [Platform.Android]: new AndroidCreator(projectId, serverKey),
  [Platform.Web]:     new WebCreator(vapidPublicKey, vapidPrivateKey, vapidSubject),
});

// Send — identical call regardless of platform
await service.send(Platform.iOS,     deviceToken, payload);
await service.send(Platform.Android, fcmToken,    payload);
await service.send(Platform.Web,     endpoint,    payload);

// Add a new platform at runtime — zero change to service code
service.registerCreator('huawei', new HuaweiCreator(huaweiConfig));
```

### Extension Points

To add a new delivery channel (e.g., Huawei Push Kit / HMS):

1. Create `HuaweiNotification implements Notification` — implement `send()` and `validate()`
2. Create `HuaweiCreator extends NotificationCreator` — override `createNotification()` to return `new HuaweiNotification(config)`
3. Register: `service.registerCreator('huawei', new HuaweiCreator(config))`

**No existing file changes required.** `NotificationService`, all other creators, all other notifications — completely untouched.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

Factory methods eliminate the need to bind application-specific classes into your code. The code only deals with the Product interface; therefore it can work with any user-defined ConcreteProduct classes.

A potential disadvantage of factory methods is that clients might have to subclass the Creator class just to create a particular ConcreteProduct object. Subclassing is fine when the client has to subclass the Creator class anyway, but otherwise the client now must deal with another point of evolution.

Here are two additional consequences:

1. **Provides hooks for subclasses.** Creating objects inside a class with a factory method is always more flexible than creating an object directly. Factory Method gives subclasses a hook for providing an extended version of an object. In the Document example, the Document class could define a factory method called `CreateFileDialog` that creates a default file dialog — a Document subclass can override this to customize it.

2. **Connects parallel class hierarchies.** The factory method is only called by Creators, but clients can find factory methods useful, especially in the case of parallel class hierarchies. When a class delegates some responsibilities to a separate class, Factory Method localizes which classes belong together.

### TypeScript-Specific Considerations

- **Abstract classes are the right tool here.** Unlike most GoF patterns, Factory Method is inherently inheritance-based ("Class scope"). TypeScript's `abstract` class with `abstract` methods maps directly to the GoF intent. Don't flatten it to an interface — the template methods need a shared concrete home.
- **Generics can parameterize the product type.** `abstract class Creator<T extends Product>` with `abstract create(): T` works well when your product hierarchy is narrow and you want the compiler to infer the concrete return type in each creator subclass.
- **Functional variant as a lighter alternative.** When the Creator has only one template method, a factory function (HOF) captures the same idea: `const makeCreator = (factory: () => Notification) => ({ sendTo: (token, payload) => factory().send(token, payload) })`. The class hierarchy is justified when there are multiple template methods sharing the factory output.
- **Structural typing enables test doubles without the class hierarchy.** In tests you can use a plain object `{ createNotification: () => mockNotification }` as a Creator — TypeScript's structural typing means it satisfies the abstract class shape for testing purposes when cast appropriately.
- **Using templates to avoid subclassing.** GoF describes a C++ template variant: `StandardCreator<MyProduct>` avoids subclassing Creator. In TypeScript this is idiomatic as a generic class: `class StandardCreator<T extends Notification> extends NotificationCreator { constructor(private readonly Ctor: new (...args: unknown[]) => T) { super(); } createNotification() { return new this.Ctor(); } }`.

### Real-World Usage in the Wild

- **NestJS**: `@nestjs/typeorm`'s repository pattern — `EntityManager.getRepository<T>(entity)` creates a typed `Repository<T>` for the active database driver. The manager is the Creator; the driver-specific repository is the ConcreteProduct.
- **React**: `createElement(type, props)` is a functional factory method. The `type` parameter (string | ComponentType) is the "subclass" decision — React defers instantiation of DOM nodes vs. components to the reconciler.
- **TypeORM**: `DataSource.createQueryBuilder()` returns the appropriate `SelectQueryBuilder` subclass for the active database driver (Postgres, MySQL, SQLite) without the caller knowing which.
- **Node.js streams**: `fs.createReadStream()`, `http.createServer()` — module-level factory functions are the functional Factory Method variant. The caller gets a `Readable` or `Server` without knowing the concrete subclass selected at runtime.
- **Smalltalk-80 MVC**: `View.defaultController` is a classic factory method — View subclasses override `defaultControllerClass` to return the controller class to instantiate.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Abstract Factory | Often implemented with | Abstract Factory classes are often implemented with factory methods. Abstract Factory is object-scope (composition); Factory Method is class-scope (inheritance). When you have a family of related products that must vary together, reach for Abstract Factory instead. |
| Template Method | Called within | Factory methods are usually called within Template Methods. The Creator's `anOperation()` is a template method; `factoryMethod()` is the abstract step it defers to subclasses. Every Factory Method is a Template Method hook; not every Template Method is a Factory Method. |
| Prototype | Alternative to | Prototypes don't require subclassing Creator. However, they often require an `Initialize` operation on the Product class. Creator uses `Initialize` to set up the object. Factory Method doesn't require such an operation. Use Prototype when the cost of subclassing Creator is too high. |

### Key Design Insights

1. **The pattern is not just about "hiding the constructor" — it is about giving subclasses control over what gets created while the superclass retains control over how it is used.** The template methods in `NotificationCreator` (`sendTo`, `broadcast`, `validatePayload`) are the reason the pattern exists. If there were no template methods, you would just inject the product directly.

2. **"Class scope" is the critical distinction from Abstract Factory.** Factory Method uses inheritance — the Creator is subclassed to change the product. Abstract Factory uses composition — a factory object is injected to change a family of products. When you only have one product type that varies by subclass, Factory Method is the right fit. When you have multiple related products that must vary together, reach for Abstract Factory.

3. **The common mistake: confusing a static factory method with the GoF Factory Method pattern.** A static method `Notification.create(platform)` that switches on a string is a "parameterized factory" or "simple factory" — not the GoF pattern. The GoF pattern's essence is inheritance: subclasses override the factory method. The parameterized variant (a registry of creators keyed by string) is a pragmatic hybrid useful when the subclassing proliferation cost is too high.
