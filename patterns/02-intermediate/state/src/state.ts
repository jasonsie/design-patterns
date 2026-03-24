/**
 * State Pattern — TCP Connection Domain
 *
 * Intent (GoF): Allow an object to alter its behavior when its internal state
 * changes. The object will appear to change its class.
 *
 * Participants:
 *   - TCPState         : the State interface (abstract state)
 *   - ClosedState,
 *     ListeningState,
 *     EstablishedState : ConcreteState classes
 *   - TCPConnection    : the Context that delegates all operations to its
 *                        current state and exposes setState() for transitions
 */

// ─── Domain Types ─────────────────────────────────────────────────────────────

/** Named labels for all legal TCP states — used in functional variant */
export type StateName = 'closed' | 'listening' | 'established';

/** Record of each operation applied to the connection, used in logging */
export interface ConnectionEvent {
  readonly state: string;
  readonly operation: string;
  readonly outcome: 'success' | 'error';
  readonly message: string;
  readonly timestamp: number;
}

// ─── State Interface ──────────────────────────────────────────────────────────

/**
 * TCPState — the State interface.
 *
 * Declares an operation for every request the Context can receive.
 * Each ConcreteState implements exactly the operations that are legal in that
 * state and throws a meaningful error for illegal ones.
 *
 * Critical difference from Strategy: state objects *know about each other* —
 * ClosedState knows it should transition to EstablishedState after connect().
 * Strategy objects are unaware of each other's existence.
 */
export interface TCPState {
  /** Human-readable name for this state — used in logs and error messages */
  readonly stateName: string;

  /**
   * Initiate a connection to a remote host.
   * Legal in: Closed → transitions to Established.
   * Illegal in: Listening, Established.
   */
  connect(conn: TCPConnection): void;

  /**
   * Send data over an established connection.
   * Legal in: Established.
   * Illegal in: Closed, Listening.
   */
  send(conn: TCPConnection, data: string): void;

  /**
   * Close the connection (or stop listening).
   * Legal in: Established → transitions to Closed.
   * Illegal in: Closed, Listening (use activeClose for listening sockets).
   */
  close(conn: TCPConnection): void;

  /**
   * Accept an incoming connection request.
   * Legal in: Listening → transitions to Established.
   * Illegal in: Closed, Established.
   */
  accept(conn: TCPConnection): void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

/**
 * TCPConnection — the Context.
 *
 * Maintains a reference to the current TCPState and delegates every operation
 * to it. Client code calls methods directly on TCPConnection — it has no idea
 * which ConcreteState is handling each call.
 *
 * setState() is public so ConcreteStates can drive transitions internally.
 * This is the key structural difference from Strategy: states themselves
 * decide which state to transition to next.
 */
export class TCPConnection {
  private state: TCPState;
  private readonly eventLog: ConnectionEvent[] = [];

  constructor(
    private readonly remoteHost: string,
    initialState: TCPState = new ClosedState(),
  ) {
    this.state = initialState;
  }

  /**
   * Expose setState so ConcreteStates can perform transitions.
   * Client code should not call this directly in normal usage.
   */
  setState(state: TCPState): void {
    this.log(this.state.stateName, 'transition', 'success',
      `→ ${state.stateName}`);
    this.state = state;
  }

  /** Current state name — useful for logging and assertions */
  getStateName(): string {
    return this.state.stateName;
  }

  /** Remote host this connection targets */
  getRemoteHost(): string {
    return this.remoteHost;
  }

  /** Full event log — immutable snapshot */
  getEventLog(): readonly ConnectionEvent[] {
    return [...this.eventLog];
  }

  /** Append a structured event to the internal log */
  log(
    state: string,
    operation: string,
    outcome: 'success' | 'error',
    message: string,
  ): void {
    const event: ConnectionEvent = {
      state,
      operation,
      outcome,
      message,
      timestamp: Date.now(),
    };
    this.eventLog.push(event);
    const icon = outcome === 'success' ? '✓' : '✗';
    console.log(`[${state.padEnd(11)}] ${icon} ${operation.padEnd(7)} ${message}`);
  }

  // ── Delegating methods — each forwards to the current state ─────────────

  /** Initiate a connection — legal only when Closed */
  connect(): void {
    this.state.connect(this);
  }

  /** Send data — legal only when Established */
  send(data: string): void {
    this.state.send(this, data);
  }

  /** Close — legal only when Established */
  close(): void {
    this.state.close(this);
  }

  /** Accept incoming — legal only when Listening */
  accept(): void {
    this.state.accept(this);
  }
}

// ─── ConcreteState 1: Closed ──────────────────────────────────────────────────

/**
 * ClosedState — ConcreteState.
 *
 * Represents a socket that has not yet been connected.
 * Legal operations: connect() → transitions to EstablishedState.
 * Illegal: send, close, accept.
 *
 * This mirrors the BSD socket model: a freshly created socket is in the
 * CLOSED state before any bind/connect/listen calls.
 */
export class ClosedState implements TCPState {
  readonly stateName = 'closed';

  connect(conn: TCPConnection): void {
    conn.log(this.stateName, 'connect', 'success',
      `Initiating connection to ${conn.getRemoteHost()}`);
    // ← Key: ClosedState knows to transition to EstablishedState
    conn.setState(new EstablishedState());
  }

  send(conn: TCPConnection, data: string): void {
    conn.log(this.stateName, 'send', 'error',
      `Cannot send "${data}" — connection is not established`);
    throw new Error(`[TCPConnection/${this.stateName}] send() called on a closed connection. Call connect() first.`);
  }

  close(conn: TCPConnection): void {
    conn.log(this.stateName, 'close', 'error',
      'Cannot close — connection is already closed');
    throw new Error(`[TCPConnection/${this.stateName}] close() called on an already-closed connection.`);
  }

  accept(conn: TCPConnection): void {
    conn.log(this.stateName, 'accept', 'error',
      'Cannot accept — not in listening mode. Call listen() first.');
    throw new Error(`[TCPConnection/${this.stateName}] accept() requires the socket to be in Listening state.`);
  }
}

// ─── ConcreteState 2: Listening ───────────────────────────────────────────────

/**
 * ListeningState — ConcreteState.
 *
 * Represents a server socket waiting for inbound connections.
 * Legal operations: accept() → transitions to EstablishedState.
 * Illegal: connect (already bound), send (no peer yet), close (use activeClose).
 *
 * In real TCP, a listening socket stays listening and spawns child sockets
 * per accepted connection. We simplify: accept() promotes this socket itself.
 */
export class ListeningState implements TCPState {
  readonly stateName = 'listening';

  constructor(private readonly port: number = 8080) {}

  connect(conn: TCPConnection): void {
    conn.log(this.stateName, 'connect', 'error',
      'Cannot connect — socket is already listening for inbound connections');
    throw new Error(`[TCPConnection/${this.stateName}] Cannot connect() a listening socket. It is bound to port ${this.port}.`);
  }

  send(conn: TCPConnection, data: string): void {
    conn.log(this.stateName, 'send', 'error',
      `Cannot send "${data}" — no peer established yet`);
    throw new Error(`[TCPConnection/${this.stateName}] send() requires an established connection. Call accept() first.`);
  }

  close(conn: TCPConnection): void {
    conn.log(this.stateName, 'close', 'error',
      'Use activeClose() to stop a listening socket');
    throw new Error(`[TCPConnection/${this.stateName}] Listening sockets cannot be closed this way.`);
  }

  accept(conn: TCPConnection): void {
    conn.log(this.stateName, 'accept', 'success',
      `Accepted incoming connection on port ${this.port}`);
    // ← ListeningState knows to transition to EstablishedState
    conn.setState(new EstablishedState());
  }
}

// ─── ConcreteState 3: Established ────────────────────────────────────────────

/**
 * EstablishedState — ConcreteState.
 *
 * Represents an active full-duplex TCP connection.
 * Legal operations: send() (data flows), close() → transitions to ClosedState.
 * Illegal: connect (already connected), accept (not a server socket in this model).
 *
 * In real TCP this corresponds to the ESTABLISHED state in RFC 793's
 * state machine — both sides have exchanged SYN/ACK.
 */
export class EstablishedState implements TCPState {
  readonly stateName = 'established';

  connect(conn: TCPConnection): void {
    conn.log(this.stateName, 'connect', 'error',
      'Already connected — cannot connect again');
    throw new Error(`[TCPConnection/${this.stateName}] connect() called on an already-established connection.`);
  }

  send(conn: TCPConnection, data: string): void {
    conn.log(this.stateName, 'send', 'success',
      `Sent ${data.length} bytes: "${data.slice(0, 40)}${data.length > 40 ? '…' : ''}"`);
    // In production: write bytes to the TCP send buffer
  }

  close(conn: TCPConnection): void {
    conn.log(this.stateName, 'close', 'success',
      'Initiating TCP FIN handshake — transitioning to Closed');
    // ← EstablishedState knows to transition back to ClosedState
    conn.setState(new ClosedState());
  }

  accept(conn: TCPConnection): void {
    conn.log(this.stateName, 'accept', 'error',
      'Cannot accept — connection is already established');
    throw new Error(`[TCPConnection/${this.stateName}] accept() requires Listening state.`);
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional State Machine — state as data, transitions as a Map.
 *
 * Instead of classes that carry both behavior and transition knowledge,
 * we represent the state machine as a pure data structure:
 *   - A Map from StateName → StateHandlers (plain objects with functions)
 *   - Transitions are values, not mutating class references
 *
 * This is idiomatic for simple state machines in functional TypeScript.
 * It shines when states are enumerable and transitions are known at build time.
 */

export interface StateHandlers {
  /** What to do when connect() is called in this state */
  connect: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
  /** What to do when send() is called in this state */
  send: (ctx: FunctionalTCPContext, data: string) => FunctionalTCPContext;
  /** What to do when close() is called in this state */
  close: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
  /** What to do when accept() is called in this state */
  accept: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
}

/** Immutable context record — operations produce a new context, never mutate */
export interface FunctionalTCPContext {
  readonly currentState: StateName;
  readonly remoteHost: string;
  readonly sentMessages: readonly string[];
}

/** Helper: create an illegal-operation handler that returns a descriptive error */
function illegalOp(
  fromState: StateName,
  operation: string,
  hint: string,
): (ctx: FunctionalTCPContext) => never {
  return (_ctx) => {
    throw new Error(`[FunctionalTCP/${fromState}] ${operation}() is illegal here. ${hint}`);
  };
}

/**
 * The state machine definition — transitions are data, not class references.
 * Each entry in the Map is the complete handler table for that state.
 * Adding a new state means adding one entry here — nothing else changes.
 */
export const tcpStateMachine: Map<StateName, StateHandlers> = new Map([
  [
    'closed',
    {
      connect: (ctx) => {
        console.log(`[functional/closed] connect → established (host: ${ctx.remoteHost})`);
        return { ...ctx, currentState: 'established' };
      },
      send: illegalOp('closed', 'send', 'Call connect() first.'),
      close: illegalOp('closed', 'close', 'Connection is already closed.'),
      accept: illegalOp('closed', 'accept', 'Call listen() to enter Listening state.'),
    },
  ],
  [
    'listening',
    {
      connect: illegalOp('listening', 'connect', 'Socket is already bound and listening.'),
      send: illegalOp('listening', 'send', 'No peer established yet. Call accept() first.'),
      close: illegalOp('listening', 'close', 'Use activeClose() to unbind a listening socket.'),
      accept: (ctx) => {
        console.log('[functional/listening] accept → established');
        return { ...ctx, currentState: 'established' };
      },
    },
  ],
  [
    'established',
    {
      connect: illegalOp('established', 'connect', 'Already connected.'),
      send: (ctx, data) => {
        console.log(`[functional/established] send: "${data}"`);
        return { ...ctx, sentMessages: [...ctx.sentMessages, data] };
      },
      close: (ctx) => {
        console.log('[functional/established] close → closed (FIN handshake)');
        return { ...ctx, currentState: 'closed', sentMessages: [] };
      },
      accept: illegalOp('established', 'accept', 'Connection is already established.'),
    },
  ],
]);

/** Factory — create a new functional TCP context in the Closed state */
export function createFunctionalTCP(remoteHost: string): FunctionalTCPContext {
  return { currentState: 'closed', remoteHost, sentMessages: [] };
}

/** Dispatch a connect event through the state machine */
export function tcpConnect(ctx: FunctionalTCPContext): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.connect(ctx);
}

/** Dispatch a send event through the state machine */
export function tcpSend(ctx: FunctionalTCPContext, data: string): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.send(ctx, data);
}

/** Dispatch a close event through the state machine */
export function tcpClose(ctx: FunctionalTCPContext): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.close(ctx);
}

/** Dispatch an accept event through the state machine */
export function tcpAccept(ctx: FunctionalTCPContext): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.accept(ctx);
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  State Pattern Demo — TCP Connection');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant: client connection ────────────────────────────────────────

  console.log('\n── OOP: Client TCP Connection ──────────────────────────');
  const conn = new TCPConnection('api.example.com:443');

  conn.connect();                              // Closed → Established
  conn.send('GET / HTTP/1.1\r\nHost: api.example.com\r\n\r\n');
  conn.send('Content-Type: application/json');
  conn.close();                               // Established → Closed

  console.log(`\nFinal state: ${conn.getStateName()}`);

  // ── OOP Variant: illegal transitions throw meaningful errors ──────────────

  console.log('\n── OOP: Illegal Transitions ────────────────────────────');
  const conn2 = new TCPConnection('db.internal:5432');

  try {
    conn2.send('SELECT 1');                   // Illegal: Closed → throws
  } catch (err) {
    console.log(`Caught expected error: ${(err as Error).message}\n`);
  }

  conn2.connect();

  try {
    conn2.connect();                          // Illegal: Established → throws
  } catch (err) {
    console.log(`Caught expected error: ${(err as Error).message}\n`);
  }

  // ── OOP Variant: server socket (Listening) ────────────────────────────────

  console.log('\n── OOP: Server Socket (Listening) ──────────────────────');
  const server = new TCPConnection('0.0.0.0:8080', new ListeningState(8080));
  server.accept();                            // Listening → Established
  server.send('HTTP/1.1 200 OK\r\n\r\nHello!');
  server.close();                             // Established → Closed

  // ── Functional Variant ────────────────────────────────────────────────────

  console.log('\n── Functional: Immutable State Machine ─────────────────');
  let ctx = createFunctionalTCP('cache.internal:6379');
  ctx = tcpConnect(ctx);
  ctx = tcpSend(ctx, 'SET key value');
  ctx = tcpSend(ctx, 'GET key');
  ctx = tcpClose(ctx);
  console.log(`Final state: ${ctx.currentState}, messages sent: ${ctx.sentMessages.length}`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: TCPConnection never uses if/switch.');
  console.log('  Each state object encapsulates legal behavior for that state.');
  console.log('  States drive their own transitions — the context just delegates.');
  console.log('═══════════════════════════════════════════════════════');
}

// Only run the demo when this file is executed directly (not when imported by tests)
const isMain = process.argv[1]?.endsWith('state.ts') || process.argv[1]?.endsWith('state.js');
if (isMain) {
  demo().catch(console.error);
}
