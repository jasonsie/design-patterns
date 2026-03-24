import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  TCPConnection,
  ClosedState,
  ListeningState,
  EstablishedState,
  createFunctionalTCP,
  tcpConnect,
  tcpSend,
  tcpClose,
  tcpAccept,
  tcpStateMachine,
  type TCPState,
  type FunctionalTCPContext,
} from './state.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const REMOTE_HOST = 'test.example.com:443';

// ─── Test 1: State-Driven Behavior — Same Context, Different Behavior Per State ──

describe('State: state-driven behavior — context delegates to current state', () => {
  it('connect() succeeds from Closed and transitions to Established', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    expect(conn.getStateName()).toBe('closed');

    conn.connect();

    expect(conn.getStateName()).toBe('established');
  });

  it('send() succeeds in Established state without throwing', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    conn.connect(); // Closed → Established

    expect(() => conn.send('Hello, server!')).not.toThrow();
  });

  it('close() succeeds in Established and transitions back to Closed', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    conn.connect(); // Closed → Established
    expect(conn.getStateName()).toBe('established');

    conn.close();

    expect(conn.getStateName()).toBe('closed');
  });

  it('accept() from ListeningState transitions to Established', () => {
    const server = new TCPConnection('0.0.0.0:9000', new ListeningState(9000));
    expect(server.getStateName()).toBe('listening');

    server.accept();

    expect(server.getStateName()).toBe('established');
  });

  it('full lifecycle: connect → send → close → state is closed again', () => {
    const conn = new TCPConnection(REMOTE_HOST);

    conn.connect();
    expect(conn.getStateName()).toBe('established');

    conn.send('GET / HTTP/1.1');
    conn.send('Host: test.example.com');
    expect(conn.getStateName()).toBe('established');

    conn.close();
    expect(conn.getStateName()).toBe('closed');
  });
});

// ─── Test 2: Illegal Transitions — Meaningful Errors Per State ────────────────

describe('State: illegal transitions — each state throws descriptive errors', () => {
  it('send() on a Closed connection throws an error about state', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    // State is 'closed'
    expect(() => conn.send('data')).toThrow(/closed/i);
  });

  it('close() on an already-closed connection throws an error', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    expect(() => conn.close()).toThrow(/closed/i);
  });

  it('accept() on a Closed connection throws — need to be in Listening first', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    expect(() => conn.accept()).toThrow(/listening/i);
  });

  it('connect() on an Established connection throws — already connected', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    conn.connect(); // Closed → Established

    expect(() => conn.connect()).toThrow(/established/i);
  });

  it('accept() on an Established connection throws', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    conn.connect(); // → Established

    expect(() => conn.accept()).toThrow(/established/i);
  });

  it('connect() on a Listening socket throws — already bound', () => {
    const server = new TCPConnection('0.0.0.0:8080', new ListeningState(8080));
    expect(() => server.connect()).toThrow(/listening/i);
  });

  it('send() on a Listening socket throws — no peer yet', () => {
    const server = new TCPConnection('0.0.0.0:8080', new ListeningState(8080));
    expect(() => server.send('data')).toThrow(/listening/i);
  });

  it('errors include the state name in the message to aid debugging', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    // Closed state: send() must mention the state name
    expect(() => conn.send('x')).toThrow(/closed/i);

    conn.connect(); // → Established
    // Established state: connect() must mention the state name
    expect(() => conn.connect()).toThrow(/established/i);
  });
});

// ─── Test 3: State Objects Know About Each Other (vs. Strategy) ───────────────

describe('State: state objects drive transitions (key difference from Strategy)', () => {
  it('ClosedState.connect() transitions context to EstablishedState — not ClosedState or ListeningState', () => {
    const conn = new TCPConnection(REMOTE_HOST, new ClosedState());
    conn.connect();
    // The state itself decided where to transition — context didn't
    expect(conn.getStateName()).toBe('established');
  });

  it('EstablishedState.close() transitions context back to ClosedState', () => {
    const conn = new TCPConnection(REMOTE_HOST, new EstablishedState());
    conn.close();
    expect(conn.getStateName()).toBe('closed');
  });

  it('ListeningState.accept() transitions context to EstablishedState', () => {
    const server = new TCPConnection('0.0.0.0:3000', new ListeningState(3000));
    server.accept();
    expect(server.getStateName()).toBe('established');
  });

  it('setState() on context can be driven externally too (for testing)', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    // Directly inject an established state — simulating a custom transition
    conn.setState(new EstablishedState());
    expect(conn.getStateName()).toBe('established');

    // Should now be able to send
    expect(() => conn.send('direct injection works')).not.toThrow();
  });

  it('event log records all state transitions and operations', () => {
    const conn = new TCPConnection(REMOTE_HOST);
    conn.connect();
    conn.send('hello');
    conn.close();

    const log = conn.getEventLog();
    // Should have: connect success, transition to established, send success, close success, transition to closed
    expect(log.length).toBeGreaterThanOrEqual(3);
    const operations = log.map((e) => e.operation);
    expect(operations).toContain('connect');
    expect(operations).toContain('send');
    expect(operations).toContain('close');
  });

  it('custom ConcreteState can be injected — open for extension', () => {
    /**
     * HalfOpenState is a brand-new state not in the original implementation.
     * Demonstrates that the pattern is open for extension without modifying
     * TCPConnection or any existing ConcreteState.
     */
    class HalfOpenState implements TCPState {
      readonly stateName = 'half-open';

      connect(conn: TCPConnection): void {
        // SYN received, transitions to established
        conn.setState(new EstablishedState());
      }

      send(conn: TCPConnection, data: string): void {
        conn.log(this.stateName, 'send', 'error', `Cannot send in half-open: ${data}`);
        throw new Error('Cannot send in half-open state');
      }

      close(conn: TCPConnection): void {
        conn.setState(new ClosedState());
      }

      accept(conn: TCPConnection): void {
        conn.log(this.stateName, 'accept', 'error', 'Cannot accept in half-open state');
        throw new Error('Cannot accept in half-open state');
      }
    }

    const conn = new TCPConnection(REMOTE_HOST, new HalfOpenState());
    expect(conn.getStateName()).toBe('half-open');

    conn.connect(); // HalfOpenState transitions to Established
    expect(conn.getStateName()).toBe('established');
  });
});

// ─── Test 4: Functional Variant — Immutable State Machine ────────────────────

describe('State: functional variant — state as data, transitions as Map', () => {
  it('createFunctionalTCP() starts in closed state with empty messages', () => {
    const ctx = createFunctionalTCP('db.test:5432');
    expect(ctx.currentState).toBe('closed');
    expect(ctx.sentMessages).toHaveLength(0);
    expect(ctx.remoteHost).toBe('db.test:5432');
  });

  it('tcpConnect() transitions closed → established immutably', () => {
    const ctx = createFunctionalTCP('host:80');
    const next = tcpConnect(ctx);

    // Original context is unchanged (immutability)
    expect(ctx.currentState).toBe('closed');
    // New context reflects the transition
    expect(next.currentState).toBe('established');
  });

  it('tcpSend() accumulates messages in sentMessages', () => {
    let ctx = createFunctionalTCP('host:80');
    ctx = tcpConnect(ctx);

    ctx = tcpSend(ctx, 'msg-1');
    ctx = tcpSend(ctx, 'msg-2');
    ctx = tcpSend(ctx, 'msg-3');

    expect(ctx.sentMessages).toEqual(['msg-1', 'msg-2', 'msg-3']);
  });

  it('tcpClose() transitions established → closed and clears messages', () => {
    let ctx = createFunctionalTCP('host:80');
    ctx = tcpConnect(ctx);
    ctx = tcpSend(ctx, 'data');

    ctx = tcpClose(ctx);

    expect(ctx.currentState).toBe('closed');
    expect(ctx.sentMessages).toHaveLength(0);
  });

  it('tcpAccept() transitions listening → established', () => {
    const listeningCtx: FunctionalTCPContext = {
      currentState: 'listening',
      remoteHost: '0.0.0.0:9090',
      sentMessages: [],
    };
    const next = tcpAccept(listeningCtx);
    expect(next.currentState).toBe('established');
  });

  it('illegal operations on functional machine throw descriptive errors', () => {
    const ctx = createFunctionalTCP('host:80');
    // closed → send is illegal
    expect(() => tcpSend(ctx, 'x')).toThrow(/closed/i);
    // closed → close is illegal
    expect(() => tcpClose(ctx)).toThrow(/closed/i);
  });

  it('tcpStateMachine covers all three states', () => {
    expect(tcpStateMachine.has('closed')).toBe(true);
    expect(tcpStateMachine.has('listening')).toBe(true);
    expect(tcpStateMachine.has('established')).toBe(true);
  });

  it('each state handler object exposes all four operations', () => {
    for (const [, handlers] of tcpStateMachine) {
      expect(typeof handlers.connect).toBe('function');
      expect(typeof handlers.send).toBe('function');
      expect(typeof handlers.close).toBe('function');
      expect(typeof handlers.accept).toBe('function');
    }
  });
});
