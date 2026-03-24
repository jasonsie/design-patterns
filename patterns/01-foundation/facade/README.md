# Facade

## Design Scenario (設計情境)

> **EN**: Your site integrates with multiple analytics providers (GA4, Meta Pixel, GTM), each requiring different event formats and SDKs. Business logic should never know which trackers exist. How would you design this?
> 
> **中文**: 網站需要與多個外部 tracking 廠商串接（GA4、Meta Pixel、GTM），而每家廠商皆需傳送不同的事件格式，業務邏輯不應知道有哪些 tracker 存在。你會如何設計與完成此需求？

---

## [R] Requirements Exploration

### Core Problem

Every analytics vendor has its own SDK, initialization ceremony, event naming convention, and payload shape. Without a unifying layer, business logic ends up importing GA4 scripts, calling `fbq()` globals, and pushing to `dataLayer[]` — all in the same checkout function. When you add a fourth provider, every call site needs updating. When you drop one, you hunt down dozens of scattered vendor calls.

The Facade pattern solves this by introducing a single `AnalyticsService` object that the rest of the application talks to. All vendor-specific complexity — loading scripts, formatting events, handling initialization race conditions, isolating failures — lives inside the service and its adapter layer. Business code calls one method: `analytics.track({ name: 'purchase', payload: { ... } })`.

### When to Use This Pattern

- You need to integrate with multiple external systems that have incompatible APIs
- Client code is accumulating direct dependencies on low-level or third-party subsystem classes
- You want to shield the application from future vendor swaps or additions
- The subsystem has complex initialization sequences (async loading, readiness checks, retry logic)
- You want to enforce error isolation — one vendor failing must not break the others

### When NOT to Use It

- There is only one vendor and it is unlikely to change — a wrapper adds indirection for no gain
- You need full access to advanced vendor APIs (segment-level audience targeting, custom attribution windows) — the facade will hide capabilities you actually need
- The "subsystem" is just one class — use it directly; a facade wrapping a single class is over-engineering

---

## [A] Architecture

### Classification

- **Category**: Structural
- **Scope**: Object
- **Core principle**: Encapsulate a complex subsystem behind a simple, unified interface — clients communicate only with the facade

### Structure

```
  Client (business logic)
        │
        │  analytics.track(event)
        ▼
  ┌─────────────────────────────────┐
  │         AnalyticsService        │  ← THE FACADE
  │  ─────────────────────────────  │
  │  + register(adapter): this      │
  │  + init(): Promise<void>        │
  │  + track(event): Promise<void>  │
  └──────┬──────────┬──────────┬───┘
         │          │          │
         ▼          ▼          ▼
   ┌──────────┐ ┌──────────┐ ┌──────────┐
   │GA4Adapter│ │MetaPixel │ │GTMAdapter│  ← subsystem classes
   │          │ │ Adapter  │ │          │     (each implements
   │init()    │ │init()    │ │init()    │      AnalyticsAdapter)
   │track()   │ │track()   │ │track()   │
   └──────────┘ └──────────┘ └──────────┘
         │          │          │
         ▼          ▼          ▼
    GA4 SDK    Meta Pixel   GTM dataLayer
    (gtag)     (fbq)        (window.dataLayer)
```

### Participants

| Role | Description |
|------|-------------|
| **Facade** (`AnalyticsService`) | Knows which adapters are registered; orchestrates initialization and event dispatch; is the only entry point for client code |
| **Subsystem classes** (`GA4Adapter`, `MetaPixelAdapter`, `GTMAdapter`) | Each wraps one vendor's specific SDK, initialization protocol, and event format; have no knowledge of the facade or each other |
| **Client** (checkout page, cart, etc.) | Calls only `analytics.track(event)` — never imports a vendor adapter or vendor SDK directly |
| **AnalyticsAdapter interface** | The contract the facade uses to communicate with all subsystem classes uniformly |

### Collaborations

At runtime:

1. Boot code calls `analytics.register(new GA4Adapter(...)).register(new MetaPixelAdapter(...)).register(new GTMAdapter(...)).init()`
2. `init()` calls each adapter's `init()` in parallel via `Promise.allSettled()` — one failure does not block the others
3. Any events tracked before `init()` resolves are queued in a pre-init buffer
4. Once initialized, the queue drains automatically: each queued event is dispatched to all adapters
5. When business code calls `analytics.track(event)`, the facade loops over all adapters with per-adapter `try/catch` — one adapter throwing does not stop delivery to the others

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// Discriminated union — TypeScript enforces correct payload shape per event name
type AnalyticsEvent =
  | { name: 'page_view';   payload: { path: string; title: string } }
  | { name: 'purchase';    payload: { orderId: string; value: number; currency: string } }
  | { name: 'add_to_cart'; payload: { productId: string; price: number } }
  | { name: 'sign_up';     payload: { method: string } };

// The contract every vendor adapter must implement
interface AnalyticsAdapter {
  readonly name: string;
  init(): Promise<void>;
  track(event: AnalyticsEvent): Promise<void>;
}
```

### Type Relationships

- `AnalyticsAdapter` is the **interface** (Target in Adapter-pattern terms) that each vendor class implements
- `GA4Adapter`, `MetaPixelAdapter`, `GTMAdapter` each **implement** `AnalyticsAdapter` — they are the subsystem classes from the Facade's perspective
- `AnalyticsService` **composes** a collection of `AnalyticsAdapter` instances
- `AnalyticsEvent` is a **discriminated union** — the `name` field acts as a type discriminant, and TypeScript narrows `payload` accordingly in each adapter's `track()` implementation

---

## [I] Interface Definition

### Public API

```typescript
// Boot code (app entry point or analytics module init)
const analytics = new AnalyticsService();

analytics
  .register(new GA4Adapter({ measurementId: 'G-XXXXXXXX' }))
  .register(new MetaPixelAdapter({ pixelId: '123456789' }))
  .register(new GTMAdapter({ containerId: 'GTM-XXXXXX' }))
  .init();  // fire-and-forget; events queued until ready

// Business logic — anywhere in the app
await analytics.track({ name: 'purchase', payload: { orderId: 'ORD-001', value: 1200, currency: 'TWD' } });
await analytics.track({ name: 'add_to_cart', payload: { productId: 'SKU-42', price: 599 } });
```

### Extension Points

To add a new vendor (e.g., Amplitude):

1. Create `adapters/amplitude.adapter.ts`
2. Implement `AnalyticsAdapter`: `init()` loads the Amplitude SDK, `track()` formats the event per Amplitude's API
3. Register it: `analytics.register(new AmplitudeAdapter({ apiKey: '...' }))`

No changes to the `AnalyticsService`, no changes to any existing adapter, no changes to business code.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF:

1. **It shields clients from subsystem components**, thereby reducing the number of objects that clients deal with and making the subsystem easier to use.

2. **It promotes weak coupling between the subsystem and its clients.** Often the components in a subsystem are strongly coupled. Weak coupling lets you vary the components of the subsystem without affecting its clients. Facades help layer a system and the dependencies between objects. They can eliminate complex or circular dependencies. This can be an important consequence when the client and the subsystem are implemented independently.

3. **It doesn't prevent applications from using subsystem classes if they need to.** Thus you can choose between ease of use and generality. Clients that need the full power of the subsystem can bypass the facade entirely.

### TypeScript-Specific Considerations

- **Discriminated union for events**: `AnalyticsEvent` uses `name` as a discriminant. Inside each adapter's `track()`, a `switch (event.name)` gives TypeScript full payload type narrowing — no casts, no `any`, no runtime shape checks needed
- **`Promise.allSettled()` over `Promise.all()`**: `allSettled` is the correct tool here — it never rejects, letting you inspect per-adapter success/failure without one vendor's outage blocking the others
- **Chaining via `this` return**: `register()` returns `this` (typed as the class), enabling the builder-style registration chain. In a module context, the facade is typically exported as a singleton (`export const analytics = new AnalyticsService()`)
- **Pre-init queue typing**: The queue is typed as `AnalyticsEvent[]` — the discriminated union ensures events queued before init are replayed with full type safety

### Real-World Usage in the Wild

- **Next.js `next/script`**: The `Script` component with `strategy="afterInteractive"` is a facade over browser script loading — consumers declare intent, the implementation handles loading order, SSR hydration, and readiness
- **Segment.js**: The entire Segment analytics library is a facade — `analytics.track()` dispatches to whatever destinations (GA, Mixpanel, Amplitude, etc.) are configured in the Segment dashboard. Business code never changes when destinations are swapped
- **AWS SDK v3 clients** (e.g., `S3Client`): Each service client is a facade over HTTP signing, retry logic, endpoint resolution, and response parsing — callers just call `client.send(command)`
- **Prisma ORM**: The `PrismaClient` is a facade over connection pooling, query builder, migration state, and adapter-specific SQL generation — business code calls `prisma.user.findMany()`

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Adapter | complement to | Adapter converts an existing interface to one clients expect; Facade defines a new simplified interface over multiple subsystems. In this example, each vendor adapter is itself an Adapter, and the AnalyticsService is the Facade that coordinates them |
| Singleton | often used with | Usually only one Facade object is needed. The GoF notes: "Thus Facade objects are often Singletons." Export `analytics` as a module-level singleton |
| Mediator | similar structure, different intent | Mediator abstracts arbitrary two-way communication between colleagues (they know the mediator); Facade is one-directional simplification (subsystem classes don't know the facade exists) |
| Abstract Factory | often used with | Abstract Factory can be used to configure which adapters to register in the Facade, hiding platform-specific subsystem implementations behind a factory |

### Key Design Insights

1. **The Facade does NOT enforce information hiding.** Unlike a private API, the facade merely provides a simpler entry point. Subsystem classes remain accessible directly. This is intentional — power users can bypass the facade when they need advanced features.

2. **The pre-init event queue is the hardest part to get right.** Business code fires events immediately on page load, before any async script has loaded. Without a queue, those early events are silently lost. The queue must be drained in order after init, and the drain must also be error-isolated per adapter.

3. **Error isolation is not optional.** In a multi-vendor analytics setup, a failing vendor (network timeout, ad blocker, script error) must never crash the page or block downstream events to working vendors. `Promise.allSettled()` at init time and `try/catch` per adapter at track time are the two required isolation boundaries.
