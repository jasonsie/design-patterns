# Factory Method

## Design Scenario (設計情境)

> **EN**: You're building a cross-platform notification system. Push notifications work differently on iOS (APNs — HTTP/2, p8 JWT auth, 4KB limit), Android (FCM — OAuth2, data vs. notification message types, 28-day TTL), and Web (Web Push RFC 8030 — VAPID keys, service worker endpoint URL). Business logic that triggers notifications (order shipped, flash sale, password reset) should not know which platform it's talking to. How do you structure notification creation so adding a new platform (e.g., Huawei HMS) requires only new files — zero changes to existing business logic?
>
> **中文**: 你正在建立跨平台通知系統。推播通知在 iOS（APNs — HTTP/2、p8 JWT 認證、4KB 限制）、Android（FCM — OAuth2、資料訊息與通知訊息類型、28 天 TTL）和 Web（Web Push RFC 8030 — VAPID 金鑰、service worker 端點 URL）上的運作方式完全不同。觸發通知的業務邏輯（訂單已出貨、限時特賣、密碼重設）不應知道運行在哪個平台。你如何組織通知的創建，使新增平台（如華為 HMS）只需新增檔案，而無需修改現有業務邏輯？

---

## [R] Requirements Exploration

### Core Problem

Without a pattern, business logic accumulates platform conditionals: `if (platform === 'ios') { APNs code } else if (platform === 'android') { FCM code }`. Every time a new delivery channel is added, you must find and modify every file that contains these branches. The sending logic, the validation logic, and the retry logic all diverge. Tests require mocking three different SDKs.

The core tension is this: what **varies** is the object being created (which notification SDK to instantiate, which payload to build), and what should remain **stable** is the business logic that uses it (validate, send, broadcast, schedule). Factory Method solves this by separating the creation decision (which subclass to instantiate) from the usage logic (the template methods in the abstract Creator). The Creator's template methods call `createNotification()` — an abstract hook — without ever knowing which concrete class it returns.

### When to Use This Pattern

- A class cannot anticipate the class of objects it must create — the "what to create" decision belongs to subclasses
- You want subclasses to specify the objects they create, while inheriting the business logic that uses those objects
- You need to localize knowledge of which helper class to create — each platform/environment gets its own Creator subclass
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
- **Scope**: Class (uses inheritance, not composition — this is what makes it "Class scope" and distinguishes it from Abstract Factory)
- **Core principle**: "Define an interface for creating an object, but let subclasses decide which class to instantiate" — defers instantiation to subclasses via inheritance

### Structure

```
       «abstract»
     NotificationCreator
     ───────────────────────
     + createNotification(): Notification  ← Factory Method (abstract)
     + sendTo(token, payload): Result      ← Template Method (uses factory method)
     + broadcast(tokens, payload): Result[]
     + validatePayload(payload): ValidationResult
              △
    ┌─────────┼──────────┐
    │         │          │
IOSCreator  AndroidCreator  WebCreator
────────    ──────────   ─────────
+ createNotification()   (each overrides the factory method)

Returns:     ↓               ↓            ↓
         IOSNotification  AndroidNotif.  WebNotification
              │                │              │
              └────────────────┴──────────────┘
                           «interface»
                           Notification
                           ──────────────────
                           + send(token, payload): Promise<Result>
                           + validate(payload): ValidationResult
                           + getPlatformConstraints(): PlatformConstraints
```

### Participants

| Role | Name in Example | Responsibility |
|------|----------------|----------------|
| Product | `Notification` | Interface that all platform-specific notifications implement. Defines the contract the Creator's template methods depend on. |
| ConcreteProduct | `IOSNotification`, `AndroidNotification`, `WebNotification` | Platform-specific implementations. Each handles its own SDK, auth, payload format, and error codes. |
| Creator | `NotificationCreator` | Abstract class that declares the factory method `createNotification()`. Provides template methods (`sendTo`, `broadcast`, `validatePayload`) that call the factory method. |
| ConcreteCreator | `IOSNotificationCreator`, `AndroidNotificationCreator`, `WebNotificationCreator` | Override `createNotification()` to return the appropriate ConcreteProduct. Each holds the platform-specific config needed to construct its product. |

### Collaborations

At runtime, the client (e.g., `NotificationService`) holds a reference to an abstract `NotificationCreator`. It calls `creator.sendTo(token, payload)`. Inside `sendTo()`, the Creator calls `this.createNotification()` — which dispatches via inheritance to the ConcreteCreator's override, which returns the appropriate `ConcreteProduct`. The Creator then calls `notification.send(token, payload)` on the returned product. The client never references any concrete class.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Product interface — all platform notifications implement this
interface Notification {
  readonly platform: Platform;
  send(recipientToken: string, payload: NotificationPayload): Promise<NotificationResult>;
  validate(payload: NotificationPayload): ValidationResult;
  getPlatformConstraints(): PlatformConstraints;
}

// Abstract Creator — defines the factory method + template methods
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
}

// ConcreteCreator — one override, one platform
class IOSNotificationCreator extends NotificationCreator {
  constructor(private config: IOSConfig) { super(); }
  createNotification(): Notification { return new IOSNotification(this.config); }
}
```

### Type Relationships

- `Notification` (interface) ← implemented by `IOSNotification`, `AndroidNotification`, `WebNotification`
- `NotificationCreator` (abstract class) ← extended by `IOSNotificationCreator`, `AndroidNotificationCreator`, `WebNotificationCreator`
- `NotificationCreator` composes `Notification` via the factory method's return type — but does not hold a `Notification` field (it creates one per method call)
- `NotificationService` (client) depends only on `NotificationCreator` and `Notification` — zero imports of concrete classes

---

## [I] Interface Definition

### Public API

```typescript
// Client code — no concrete class names appear here
const service = new NotificationService({
  [Platform.iOS]:     new IOSNotificationCreator(iosConfig),
  [Platform.Android]: new AndroidNotificationCreator(androidConfig),
  [Platform.Web]:     new WebNotificationCreator(webConfig),
});

// Send — identical call regardless of platform
await service.send(Platform.iOS, deviceToken, payload);
await service.send(Platform.Android, fcmToken, payload);
await service.send(Platform.Web, subscriptionEndpoint, payload);

// Bulk broadcast
const summary = await service.broadcastBulk({ payload, targets });

// Pre-flight validation across all platforms
const validations = service.validateForAllPlatforms(payload);

// Add a new platform at runtime — zero change to existing code
service.registerCreator('huawei', new HuaweiNotificationCreator(huaweiConfig));
```

### Extension Points

To add a new delivery channel (e.g., Huawei Push Kit / HMS):

1. Create `HuaweiNotification implements Notification` — implement `send()`, `validate()`, `getPlatformConstraints()`
2. Create `HuaweiNotificationCreator extends NotificationCreator` — override `createNotification()` to return `new HuaweiNotification(config)`
3. Register: `service.registerCreator('huawei', new HuaweiNotificationCreator(config))`

**No existing file changes required.** `NotificationService`, all other creators, all other notifications — completely untouched.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

1. **Eliminates tight coupling to application-specific classes.** The Creator only works with the Product interface. New product variants can be introduced without changing the Creator or client code.

2. **Provides hooks for subclasses.** Creating objects inside a class with a factory method is always more flexible than creating an object directly. The factory method gives subclasses a hook for providing an extended version of an object.

3. **Connects parallel class hierarchies.** When the creation of different products is distributed across separate Creator subclasses, each subclass is responsible for one product type. This localizes knowledge: `IOSNotificationCreator` is the only class that knows about `IOSNotification`.

4. **The potential disadvantage: one more subclass per product variant.** Clients might need to subclass the Creator class just to create a particular ConcreteProduct object. This is fine if the client has to subclass the Creator class anyway — but if not, it introduces an extra level of indirection. The parameterized factory method variant (a registry + switch) is a practical escape hatch for this.

### TypeScript-Specific Considerations

- **Abstract classes are the right tool here.** Unlike most GoF patterns, Factory Method is inherently inheritance-based ("Class scope"). TypeScript's `abstract` class with `abstract` methods maps directly to the GoF intent. Don't flatten it to an interface — the template methods need a shared concrete home.
- **Generics can parameterize the product type.** `abstract class Creator<T extends Product>` with `abstract create(): T` works well when your product hierarchy is narrow and you want the compiler to infer the concrete return type in each creator.
- **Functional variant as a lighter alternative.** When the Creator has only one template method, a factory function (HOF) captures the same idea: `const makeCreator = (factory: () => Notification) => ({ sendTo: (token, payload) => factory().send(token, payload) })`. The class hierarchy is justified when there are multiple template methods sharing the factory output.
- **Structural typing enables test doubles without the class hierarchy.** In tests you can use a plain object `{ createNotification: () => mockNotification }` as a Creator — TypeScript's structural typing means it satisfies the abstract class shape for testing purposes (via casting or using the interface instead of the class as the dependency type).

### Real-World Usage in the Wild

- **NestJS**: `@nestjs/typeorm`'s repository pattern uses factory method internally — `EntityManager` creates typed `Repository<T>` instances via `getRepository<T>(entity)`. The manager doesn't know the entity class until the factory method is called with the type argument.
- **React**: `createElement` is a functional factory method. The `type` parameter (string | ComponentType) is the "subclass" decision — React defers the instantiation of DOM nodes vs. components to the reconciler.
- **TypeORM**: `DataSource.createQueryBuilder()` is a factory method — the datasource creates the appropriate `SelectQueryBuilder` subclass for the active database driver (Postgres, MySQL, SQLite) without the caller knowing which.
- **Angular**: The `ComponentFactoryResolver` (pre-Ivy) was a textbook Factory Method — you resolved a `ComponentFactory<T>` and used it to create components, with the resolver choosing the right factory based on the component type.
- **Node.js streams**: `fs.createReadStream()`, `http.createServer()` — module-level factory functions are the functional Factory Method variant. The caller gets a `Readable` or `Server` without knowing the concrete subclass the runtime selected.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Abstract Factory | Often used with | Abstract Factory is frequently implemented using Factory Methods. Abstract Factory is object-scope (composition); Factory Method is class-scope (inheritance). When you have a family of products (not just one), Abstract Factory generalizes this pattern. |
| Template Method | Similar structure, same mechanism | Factory Method is a specialization of Template Method where the deferred step is object creation. `createNotification()` IS a template method hook. Every Factory Method is a Template Method; not every Template Method is a Factory Method. |
| Prototype | Alternative to (when cloning is cheaper) | Instead of subclassing a Creator to override the factory method, configure a Creator with a prototype instance and clone it to create new products. Avoids the subclassing proliferation cost at the expense of requiring all products to support cloning. |

### Key Design Insights

1. **The pattern is not just about "hiding the constructor" — it is about giving subclasses control over what gets created while the superclass retains control over how it is used.** The template methods in `NotificationCreator` (`sendTo`, `broadcast`, `validatePayload`) are the reason the pattern exists. If there were no template methods, you'd just inject the product directly.

2. **"Class scope" is the critical distinction from Abstract Factory.** Factory Method uses inheritance — the Creator is subclassed to change the product. Abstract Factory uses composition — a factory object is injected to change a family of products. When you only have one product type that varies by subclass, Factory Method is the right fit. When you have multiple related products that must vary together, reach for Abstract Factory.

3. **The common mistake: confusing a static factory method with the GoF Factory Method pattern.** A static method `Notification.create(platform)` that switches on a string is a "parameterized factory" or "simple factory" — not the GoF pattern. The GoF pattern's essence is inheritance: subclasses override the factory method, not a switch statement. The parameterized variant (a registry of creators keyed by string) is a pragmatic hybrid useful when the subclassing proliferation cost is too high.
