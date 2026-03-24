# Observer

## Design Scenario (設計情境)

> **EN**: Your dashboard shows real-time stock prices. Multiple UI components (line chart, price ticker, alert system, portfolio summary) all need to update whenever a stock price changes. How do you keep them in sync without tight coupling?
> **中文**: 你的儀表板需要顯示即時股價。多個 UI 元件（折線圖、價格跑馬燈、警示系統、投資組合摘要）都需要在股價變動時更新。你如何在不緊耦合的情況下保持同步？

---

## [R] Requirements Exploration

### Core Problem

A stock price feed publishes new prices continuously. The naive approach is to have the feed call each widget directly: `chart.update(price)`, `ticker.update(price)`, `alertSystem.check(price)`, `portfolio.recalculate(price)`. This couples the feed to every consumer. When a new widget is added, the feed class must be modified. When a widget is removed, the feed must be updated. The feed and all its consumers now share a change dependency — a modification to any widget's update method signature breaks the feed.

The Observer pattern solves this by inverting the dependency. The Subject (stock feed) knows only about an abstract `Observer` interface — not about charts, tickers, or alerts. Concrete observers register themselves with the subject and receive notifications automatically. The subject broadcasts to its list; it has no idea what is on the other end. Adding or removing observers requires zero changes to the subject, satisfying the Open/Closed Principle completely.

### When to Use This Pattern
- One object's state change must trigger updates in an open-ended, runtime-defined set of dependents
- You need to decouple the source of events from the consumers of events
- The number of consumers is not known at compile time — they register and deregister at runtime
- You want to broadcast to multiple objects without making assumptions about who they are
- Implementing distributed event systems where the publisher should have no knowledge of subscribers

### When NOT to Use It
- The update relationship is one-to-one and fixed at compile time — a direct method call is clearer
- Observers need to communicate with each other after notification — use Mediator instead (centralized coordination vs. distributed notification)
- The update order matters strictly and must be guaranteed — Observer provides no ordering guarantees by default
- Memory leaks are a concern and you cannot reliably unsubscribe — leaked observer references keep subjects alive

---

## [A] Architecture

### Classification
- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Program to interfaces, not implementations — the Subject depends only on the Observer interface, enabling any number of concrete observers to subscribe without the Subject knowing their types

### Structure

```
    ┌───────────────────────────┐
    │       <<interface>>       │
    │         Subject           │
    │───────────────────────────│
    │ + subscribe(o: Observer)  │
    │ + unsubscribe(o: Observer)│
    │ + notify(): void          │
    └─────────────┬─────────────┘
                  △ implements
                  │
    ┌─────────────────────────────────┐
    │         ConcreteSubject         │
    │─────────────────────────────────│
    │ - observers: Observer[]         │
    │ - state: T                      │
    │─────────────────────────────────│
    │ + subscribe(o: Observer): void  │
    │ + unsubscribe(o: Observer): void│
    │ + notify(): void                │
    │ + setState(s: T): void          │
    │ + getState(): T                 │
    └─────────────────────────────────┘
                  │ notifies (1-to-many)
                  ▼
    ┌──────────────────────────────┐
    │       <<interface>>          │
    │          Observer            │
    │──────────────────────────────│
    │ + update(event: Event): void │
    └──────────────────────────────┘
                  △ implements
      ┌───────────┼───────────────┐
      │           │               │
      ▼           ▼               ▼
  PriceTicker  LineChart     AlertSystem
  Observer     Observer      Observer
```

### Participants
| Role | Description |
|------|-------------|
| `Subject` (StockSubject) | Defines the interface for managing and notifying observers. Knows only about the `Observer` interface — never about concrete observers. |
| `ConcreteSubject` (StockFeed) | Maintains the list of registered observers and the current state (stock prices). Calls `notify()` on every state change. |
| `Observer` (StockObserver) | The interface that all concrete observers must implement. Defines the `update()` method the Subject calls. |
| `ConcreteObserver` (PriceTickerObserver, ChartObserver, etc.) | Implements `update()` to react to state changes. Each defines its own reaction logic independently. |

### Collaborations

1. The client creates a `StockFeed` (ConcreteSubject) and several observer instances.
2. Each observer calls `feed.subscribe(this)` to register.
3. When stock data arrives, the feed updates its internal state and calls `notify()`.
4. `notify()` iterates the observer list and calls `observer.update(event)` on each one.
5. Each observer reads what it needs from the event and independently decides how to react.
6. At any point, an observer can call `feed.unsubscribe(this)` to stop receiving updates.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The event payload — what observers receive
interface StockEvent {
  readonly symbol: string;
  readonly price: number;
  readonly previousPrice: number;
  readonly changePercent: number;
  readonly volume: number;
  readonly timestamp: Date;
}

// The Observer contract — every concrete observer implements this
interface StockObserver {
  readonly name: string;
  update(event: StockEvent): void;
}

// The Subject contract — the feed implements this
interface StockSubject {
  subscribe(observer: StockObserver): void;
  unsubscribe(observer: StockObserver): void;
  notify(event: StockEvent): void;
}

// Current price state held by the Subject
interface StockPrice {
  readonly symbol: string;
  readonly price: number;
  readonly volume: number;
  readonly lastUpdated: Date;
}
```

### Type Relationships
- `StockFeed` **implements** `StockSubject` — it IS a subject, maintains the observer list
- `PriceTickerObserver`, `ChartObserver`, etc. **implement** `StockObserver` — they ARE observers
- `StockFeed` **composes** `StockObserver[]` — it holds references to registered observers
- `StockEvent` **extends** `StockPrice` conceptually — it is the notification payload derived from state changes

---

## [I] Interface Definition

### Public API

```typescript
// Subscribe and receive notifications
const feed = new StockFeed();
const ticker = new PriceTickerObserver();
feed.subscribe(ticker);

// Update triggers notification to all registered observers
feed.updatePrice('AAPL', 185.50, 2_400_000);
// → ticker.update(event) is called automatically

// Unsubscribe at any time
feed.unsubscribe(ticker);

// Functional variant — using closures instead of classes
const unsubscribe = feed.on('TSLA', (event) => {
  console.log(`TSLA: $${event.price}`);
});
unsubscribe(); // stop receiving
```

### Extension Points

To add a new observer (e.g., a news sentiment overlay):
1. Implement the `StockObserver` interface
2. Implement `update(event: StockEvent): void` with your reaction logic
3. Call `feed.subscribe(new NewsSentimentObserver())`
4. The `StockFeed` class requires **zero changes**

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

1. **Abstract coupling between Subject and Observer.** The Subject and Observer are loosely coupled — the Subject knows only that its observers implement the `Observer` interface. It has no knowledge of their concrete classes. This makes it easy to reuse subjects and observers independently, and to add observers without modifying the subject.

2. **Support for broadcast communication.** Unlike a direct method call (one-to-one), Observer supports one-to-many broadcast. The Subject sends to all registered observers without knowing how many there are. Observers can be added or removed at runtime.

3. **Unexpected updates.** Because observers are decoupled, a Subject cannot know the full cost of a `notify()` call — one observer might trigger cascading updates in other subjects, causing complex update chains that are hard to trace. If Observer A's `update()` modifies Subject B, which notifies Observer C, which modifies Subject A again, you have a cycle.

4. **No ordering guarantee.** Observers receive notifications in the order they subscribed (in this implementation), but the GoF pattern makes no ordering guarantees. If observers have interdependencies, ordering matters and must be managed explicitly.

5. **Memory leak risk.** Observers that subscribe but never unsubscribe will be kept alive as long as the Subject exists. In long-lived subjects this is a common source of memory leaks in JavaScript/TypeScript — always call `unsubscribe()` in component cleanup.

### TypeScript-Specific Considerations

- **Generics:** Make the pattern fully generic with `Observer<T>` and `Subject<T>` where `T` is the event type. This eliminates type casting in `update()` implementations.
- **EventEmitter-style functional variant:** Replace the class hierarchy with a `Map<string, Set<Listener>>`. Each `on(event, fn)` call returns an `unsubscribe()` function (closure), mimicking Node.js `EventEmitter` or the `addEventListener` DOM API — this is idiomatic modern TypeScript.
- **WeakRef observers:** For UI components that may be garbage collected, store `WeakRef<Observer>` in the subject's list and prune dead refs during `notify()`.
- **Readonly event payloads:** Type event objects as `Readonly<T>` or with `readonly` fields to prevent observers from mutating shared state.

### Real-World Usage in the Wild

- **Node.js `EventEmitter`**: The foundational Observer implementation in Node.js. `emitter.on('data', handler)` is exactly Observer — the emitter maintains a map of event names to handler arrays and broadcasts with `emit()`.
- **React `useState` / `useSyncExternalStore`**: React's state model is Observer. When state changes, React notifies all subscribed components (observers) to re-render. `useSyncExternalStore` explicitly exposes `subscribe` and `getSnapshot` — a direct implementation of the Subject/Observer contract.
- **RxJS `Observable`**: The reactive extensions library is a supercharged Observer pattern. `Observable.subscribe(observer)` is the canonical Observer subscription. The entire RxJS library is built on Subject/Observer semantics.
- **Vue.js reactivity system**: Vue 3's `ref()` and `reactive()` implement Observer internally — each reactive value is a Subject that notifies its dependent computed values and watchers (observers) when it changes.
- **DOM `addEventListener`**: `element.addEventListener('click', handler)` is Observer. The DOM element is the Subject; the handler is the Observer. `removeEventListener` is `unsubscribe`.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Mediator | Alternative for many-to-many | Observer is distributed (each subject notifies directly); Mediator is centralized (all communication goes through one object). Use Mediator when the communication graph between components is complex. |
| State | Often combined | State pattern changes an object's behavior; those state changes often trigger Observer notifications to keep dependent views in sync. |
| Singleton | Frequently combined | The Subject is often a Singleton (e.g., a global event bus or store) so all consumers subscribe to the same instance. |
| Iterator | Implementation detail | Traversing the observer list inside `notify()` uses iteration. The GoF notes that subjects can use Iterator to traverse observer collections. |
| Publish-Subscribe | Variant / evolution | Pub/Sub adds a message broker between publishers and subscribers. Observer is direct (subject knows observer interface); Pub/Sub is fully decoupled (neither side knows the other). |

### Key Design Insights

1. **The Subject owns the observer list, not the observers.** A common mistake is to let observers register themselves somewhere global. The Subject must manage subscriptions — it is the one calling `notify()` and must know exactly who to call.
2. **Push vs. Pull notification models matter at scale.** The GoF identifies two models: *push* (Subject sends full event data in `update()`) and *pull* (Subject sends itself and observers query what they need via `getState()`). Push is simpler; pull avoids sending data observers don't care about and is better when observers have divergent information needs.
3. **Always design an unsubscribe path.** In JavaScript, a Subject holding references to UI component observers will prevent garbage collection of those components. Every `subscribe()` call must have a corresponding `unsubscribe()` path, typically called in component cleanup (`componentWillUnmount`, `useEffect` return, `onDestroy`).
