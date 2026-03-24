/**
 * TCP Connection — Shared Types & Interfaces
 *
 * All domain types, state interface, and functional variant types
 * used across the tcp-connection example.
 */

// ─── Domain Types ─────────────────────────────────────────────────────────────

/** Named labels for all legal TCP states */
export type StateName = 'closed' | 'listening' | 'established';

/** Record of each operation applied to the connection */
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
 * Key distinction from Strategy: state objects know about each other —
 * ClosedState knows to transition to EstablishedState after connect().
 */
export interface TCPState {
  /** Human-readable name for this state */
  readonly stateName: string;

  /** Initiate a connection — legal in Closed only, transitions to Established */
  connect(conn: TCPConnectionContext): void;

  /** Send data — legal in Established only */
  send(conn: TCPConnectionContext, data: string): void;

  /** Close — legal in Established only, transitions to Closed */
  close(conn: TCPConnectionContext): void;

  /** Accept an inbound connection — legal in Listening only, transitions to Established */
  accept(conn: TCPConnectionContext): void;
}

// ─── Context Interface ────────────────────────────────────────────────────────

/**
 * TCPConnectionContext — minimal interface exposed to ConcreteStates.
 *
 * States receive this interface so they can call setState() and log()
 * without depending on the full TCPConnectionService implementation.
 */
export interface TCPConnectionContext {
  setState(state: TCPState): void;
  getStateName(): string;
  getRemoteHost(): string;
  log(state: string, operation: string, outcome: 'success' | 'error', message: string): void;
}

// ─── Functional Variant Types ─────────────────────────────────────────────────

/** Handler table for a single state in the functional state machine */
export interface StateHandlers {
  connect: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
  send: (ctx: FunctionalTCPContext, data: string) => FunctionalTCPContext;
  close: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
  accept: (ctx: FunctionalTCPContext) => FunctionalTCPContext;
}

/** Immutable context record — every operation produces a new context */
export interface FunctionalTCPContext {
  readonly currentState: StateName;
  readonly remoteHost: string;
  readonly sentMessages: readonly string[];
}
