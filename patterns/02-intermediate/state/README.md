# State

## Design Scenario (設計情境)

> **EN**: You're building a TCP connection object. Its behavior differs dramatically based on current state: a Closed connection can only connect, not send. A Listening socket can only accept, not connect. An Established connection can send and close. The naïve approach nests `if (state === 'closed')` checks inside every method — and grows unmanageable with each new state or operation.
> **中文**: 你正在實作一個 TCP 連線物件。它的行為會依當前狀態而截然不同：Closed 狀態只能 connect，不能 send；Listening 狀態只能 accept，不能 connect；Established 狀態可以 send 和 close。直觀做法是在每個方法裡放 `if (state === 'closed')` 判斷，但隨著狀態和操作增加，程式碼會變得難以維護。

---

## [R] Requirements Exploration

### Core Problem

A TCP connection object exposes four operations: `connect`, `send`, `close`, `accept`. The legal set differs per state:

| State       | connect | send | close | accept |
|-------------|:-------:|:----:|:-----:|:------:|
| Closed      | ✓       | ✗    | ✗     | ✗      |
| Listening   | ✗       | ✗    | ✗     | ✓      |
| Established | ✗       | ✓    | ✓     | ✗      |

Without State, every method is a nest of conditionals:

```typescript
send(data: string): void {
  if (this.state === 'closed') throw new Error('...');
  if (this.state === 'listening') throw new Error('...');
  // actual send logic
}
```

With three states and four operations that's 12 conditional branches scattered across the class. Adding a fourth state (e.g., `TIME_WAIT`, `SYN_SENT`, `HALF_OPEN`) means opening every method to add another branch — violating Open/Closed.

State solves this by representing each mode of behavior as a separate object. The Context holds a reference to the current state and delegates every operation to it. Illegal operations throw in the state object — not in a central pile of conditionals. States also drive their own transitions: `ClosedState.connect()` knows to switch the Context to `EstablishedState`. This self-referential transition knowledge is the defining structural difference between State and Strategy.

### When to Use This Pattern

- An object's behavior depends on its current state and must change at runtime
- Operations have large conditional branches testing the same state variable across many methods
- You have multiple operations that share state-dependent conditionals — more than 2-3 states or 2-3 operations is a strong signal
- You need to add new states frequently without modifying existing state logic
- The finite set of states and transitions is a core domain concept (protocol machines, order lifecycles, document workflows, UI component modes)

### When NOT to Use It

- You only have 2 states and 1-2 operations — a simple boolean field is clearer
- Transitions are purely external (no state-driven self-transitions) — Strategy with a client-controlled swap is simpler
- States are transient and the cost of allocating objects per-transition is prohibitive at scale (consider a flat lookup table or enum + switch instead)
- States share 80% of their behavior — an abstract base class with selective overrides avoids repetition better

---

## [A] Architecture

### Classification

- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Localize state-dependent behavior — each mode of behavior is an object, illegal transitions throw in the state, not in a central pile of conditionals

### Structure

```
┌─────────────────────────────────────────┐
│            TCPConnection                │   ← Context
│─────────────────────────────────────────│
│ - state: TCPState                       │
│─────────────────────────────────────────│
│ + connect(): void                       │
│ + send(data: string): void              │
│ + close(): void                         │
│ + accept(): void                        │
│ + setState(state: TCPState): void       │   ← called by states
└────────────────┬────────────────────────┘
                 │ delegates to (composition)
                 ▼
       ┌─────────────────────┐
       │    <<interface>>    │
       │      TCPState       │
       │─────────────────────│
       │ + connect(conn)     │
       │ + send(conn, data)  │
       │ + close(conn)       │
       │ + accept(conn)      │
       └──────────┬──────────┘
                  △ implements
        ┌─────────┼─────────────┐
        │         │             │
        ▼         ▼             ▼
   ClosedState  ListeningState  EstablishedState
   ────────────  ─────────────  ─────────────────
   connect() →  accept() →     send() works
   Established  Established    close() → Closed
```

### Participants

| Role | Description |
|------|-------------|
| `TCPState` | The State interface — declares all operations. Each ConcreteState implements legal ones and throws for illegal ones. |
| `ClosedState` | Permits only `connect()` → transitions to `EstablishedState`. All other operations throw. |
| `ListeningState` | Permits only `accept()` → transitions to `EstablishedState`. Represents a server socket awaiting inbound connections. |
| `EstablishedState` | Permits `send()` and `close()` → close transitions to `ClosedState`. Represents an active full-duplex channel. |
| `TCPConnection` | The Context. Holds the current state, delegates all operations to it, exposes `setState()` for states to drive transitions. |

### Collaborations

```
Client       TCPConnection        ClosedState       EstablishedState
  │                │                    │                   │
  │  connect()     │                    │                   │
  │───────────────►│                    │                   │
  │                │  connect(this)     │                   │
  │                │───────────────────►│                   │
  │                │                    │ setState(new      │
  │                │◄───────────────────│ EstablishedState) │
  │                │                    │                   │
  │  send("data")  │                    │                   │
  │───────────────►│                    │                   │
  │                │  send(this,"data") │                   │
  │                │──────────────────────────────────────► │
  │                │                    │         [writes]  │
  │                │◄──────────────────────────────────────│
```

The Context delegates without knowing which concrete state handles the call. States handle transitions by calling `conn.setState(newState)` — the Context is a passive carrier.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
interface TCPState {
  readonly stateName: string;
  connect(conn: TCPConnection): void;
  send(conn: TCPConnection, data: string): void;
  close(conn: TCPConnection): void;
  accept(conn: TCPConnection): void;
}

// Functional variant — state as data
type StateName = 'closed' | 'listening' | 'established';

interface FunctionalTCPContext {
  readonly currentState: StateName;
  readonly remoteHost: string;
  readonly sentMessages: readonly string[];
}

interface StateHandlers {
  connect: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
  send: (ctx: FunctionalTCPContext, data: string) => FunctionalTCPContext;
  close: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
  accept: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
}

const tcpStateMachine: Map<StateName, StateHandlers> = new Map([...]);
```

### Type Relationships

- `TCPState` is the **interface** — the stable abstraction `TCPConnection` depends on
- `ClosedState`, `ListeningState`, `EstablishedState` **implement** `TCPState` — they know each other by reference
- `TCPConnection` **composes** a `TCPState` via the interface (never a concrete class)
- `FunctionalTCPContext` is an **immutable value object** — operations return new contexts

---

## [I] Interface Definition

### Public API (OOP)

```typescript
// 1. Create a connection in Closed state (default)
const conn = new TCPConnection('api.example.com:443');

// 2. Transition through legal states
conn.connect();                          // Closed → Established
conn.send('GET / HTTP/1.1\r\n\r\n');    // Established: sends data
conn.close();                            // Established → Closed

// 3. Server socket — inject initial state
const server = new TCPConnection('0.0.0.0:8080', new ListeningState(8080));
server.accept();                          // Listening → Established
server.send('HTTP/1.1 200 OK\r\n\r\n');
server.close();                           // Established → Closed

// 4. Illegal transitions throw with state context
try {
  conn.send('data'); // conn is now Closed after step 2
} catch (err) {
  // "[TCPConnection/closed] send() called on a closed connection. Call connect() first."
}
```

### Public API (Functional)

```typescript
// State machine as a Map — transitions are data
let ctx = createFunctionalTCP('cache.internal:6379');
ctx = tcpConnect(ctx);          // closed → established
ctx = tcpSend(ctx, 'PING');     // established: append to sentMessages
ctx = tcpClose(ctx);            // established → closed

// Immutability: original context unchanged
const original = createFunctionalTCP('host');
const connected = tcpConnect(original);
original.currentState; // still 'closed'
connected.currentState; // 'established'
```

### Extension Points

To add a new state (e.g., `TIME_WAIT` after `close()`):

```typescript
class TimeWaitState implements TCPState {
  readonly stateName = 'time-wait';

  // Only legal op: wait out 2*MSL, then transition to Closed
  connect(conn: TCPConnection): void { throw ... }
  send(conn: TCPConnection, data: string): void { throw ... }
  close(conn: TCPConnection): void {
    // 2*MSL elapsed — transition to Closed
    conn.setState(new ClosedState());
  }
  accept(conn: TCPConnection): void { throw ... }
}

// Update EstablishedState.close() to go to TimeWaitState instead of ClosedState
```

Only `EstablishedState.close()` changes (the single state that transitions to `TIME_WAIT`). `TCPConnection` is untouched.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF "State" section:

1. **Localizes state-specific behavior and partitions behavior for different states.** The State pattern puts all behavior associated with a particular state into one object. Because all state-specific code lives in a State subclass, new states and transitions can be added easily by defining new subclasses. An alternative is to use data values to define internal states and have Context operations check the data explicitly. But then we'd have identical conditional statements scattered throughout Context's implementation. Adding a new state could require changing several operations, which complicates maintenance.
2. **It makes state transitions explicit.** When an object defines its current state solely in terms of internal data values, its state transitions have no explicit representation; they only show up as assignments to some variables. Introducing separate objects for different states makes the transitions more explicit. Also, State objects can protect the Context from inconsistent internal states, because state transitions are atomic from the Context's perspective — they happen by rebinding one variable (the Context's State object pointer), not several.
3. **State objects can be shared.** If State objects have no instance variables — that is, the state they represent is encoded entirely in their type — then Contexts can share a State object. When states are shared this way, they are essentially flyweights (see Flyweight, 195) with no intrinsic state, only behavior.

### State vs. Strategy — The Key Distinction

Both patterns have a Context holding a reference to an interchangeable interface. The difference is semantic and structural:

| Dimension | State | Strategy |
|-----------|-------|----------|
| Who changes the object? | The state objects themselves (self-transition via `setState`) | The client, externally (`setStrategy`) |
| Do objects know each other? | Yes — `ClosedState` instantiates `EstablishedState` | No — strategies are independent |
| Transition trigger | Internal conditions / events | External client decision |
| Metaphor | An object that *is* in a mode | An object that *uses* an algorithm |
| Real-world analogy | TCP connection, order lifecycle, vending machine | Sorting algorithm, payment method, compression codec |

### TypeScript-Specific Considerations

- **`readonly stateName`**: Declared on the interface and on each class to ensure every state is identifiable for logging, debugging, and test assertions without instanceof checks.
- **Functional variant with `Map<StateName, StateHandlers>`**: Avoids class proliferation for simple machines. Transitions are pure data; the Map is the state machine definition. Easy to serialize, test in isolation, and extend by adding a Map entry.
- **Generics for typed Context**: Parameterize the state interface `TCPState<TContext>` to make states reusable across different context types without casting.
- **Discriminated unions as alternative**: For a *closed* set of states you own and never extend, a discriminated union + exhaustive `switch` in each method is simpler and catches missing cases at compile-time. State classes win when the set is open or state logic is complex enough to warrant encapsulation.

### Real-World Usage in the Wild

- **`XState` (state machine library)**: The dominant state machine library for JavaScript/TypeScript. Defines states, events, and transitions as a pure JSON-serializable config object — the functional variant of State at scale. Used by Stately.ai, many React/Vue apps, and embedded systems.
- **Node.js `net.Socket`**: A `Socket` in Node.js behaves differently depending on whether it is unconnected, connecting, connected, or destroyed. The internal state machine is implemented with flags, but the behavioral pattern matches State exactly — `write()` on a destroyed socket is silently buffered, not an error, which is a state-driven behavior choice.
- **React component lifecycle**: A React component transitions through mounting → updating → unmounting. Each phase permits different operations: `setState` after unmount logs a warning (illegal transition), effects run only in certain phases. The lifecycle is a State machine encoded in the React reconciler.
- **Redux / Zustand reducers**: A reducer is a functional state machine: `(state, action) => newState`. The current state determines which transitions are legal. This is the functional State variant — the Map of handlers is the reducer's switch statement.
- **Workflow engines (Temporal, AWS Step Functions)**: Long-running workflows are explicit state machines. Each activity is a state; transitions are events. The State pattern underpins the entire execution model.

### Related Patterns

| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Strategy | Similar structure, different intent | Strategy is chosen externally; State transitions internally. Strategy objects don't know each other; State objects do. |
| Flyweight | Optimization | Stateless ConcreteState objects can be shared across many Contexts — one `ClosedState` instance serves all connections. |
| Singleton | Optimization | When a ConcreteState holds no mutable instance data, it can be a Singleton — ensures only one instance per state. |
| Template Method | Complement | Base State class with default (throw) implementations for all operations — subclasses only override legal ones. Reduces boilerplate per ConcreteState. |
| Command | Complement | Each user action in a stateful UI can be a Command; the State determines which Commands are enabled. State guards Command execution. |

### Key Design Insights

1. **The state interface models the object's entire capability surface.** Every operation the Context can receive must appear on the State interface — even operations that are illegal in most states. This is what makes each state self-contained.
2. **Illegal transitions are first-class citizens.** Rather than silently ignoring illegal calls, each state throws a specific error that names the current state and the required pre-condition. This makes bugs immediate and diagnostic.
3. **States own transitions — not the Context.** The Context doesn't have a transition table. `ClosedState` instantiates `EstablishedState` directly. This keeps transition logic co-located with the state that initiates it.
4. **Common mistake — treating State like Strategy**: If you find yourself swapping states from outside the state objects based on external logic, you've drifted toward Strategy. The pattern breaks down when transitions are externally controlled — the whole point of State is that states govern their own successors.
