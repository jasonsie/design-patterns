/**
 * TCPConnectionService — the Context
 *
 * Maintains a reference to the current TCPState and delegates every
 * operation to it. Client code calls methods directly on this service;
 * it has no knowledge of which ConcreteState is handling each call.
 *
 * setState() is public so ConcreteStates can drive transitions. This is
 * the defining structural difference from Strategy — states themselves
 * decide which state to transition to next.
 */

import type { ConnectionEvent, TCPConnectionContext, TCPState } from '../types/index.js';
import { ClosedState } from '../states/index.js';

export class TCPConnectionService implements TCPConnectionContext {
  private state: TCPState;
  private readonly eventLog: ConnectionEvent[] = [];

  constructor(
    private readonly remoteHost: string,
    initialState: TCPState = new ClosedState(),
  ) {
    this.state = initialState;
  }

  /**
   * Expose setState so ConcreteStates can perform transitions internally.
   * Client code should not call this directly in normal usage.
   */
  setState(state: TCPState): void {
    this.log(this.state.stateName, 'transition', 'success', `→ ${state.stateName}`);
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

  /** Append a structured event to the internal log and print it */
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
    console.log(`[${state.padEnd(11)}] ${icon} ${operation.padEnd(10)} ${message}`);
  }

  // ── Delegating methods — each forwards to the current state ───────────────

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
