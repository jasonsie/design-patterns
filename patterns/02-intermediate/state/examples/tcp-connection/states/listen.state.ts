/**
 * ListeningState — ConcreteState
 *
 * Represents a server socket waiting for inbound connections.
 *
 * Legal operations:
 *   accept() → transitions to EstablishedState
 *
 * Illegal operations (throw):
 *   connect (already bound), send (no peer yet), close (use activeClose)
 *
 * In real TCP, a listening socket stays listening and spawns child sockets
 * per accepted connection. We simplify: accept() promotes this socket itself.
 */

import type { TCPConnectionContext, TCPState } from '../types/index.js';
import { EstablishedState } from './established.state.js';

export class ListeningState implements TCPState {
  readonly stateName = 'listening';

  constructor(private readonly port: number = 8080) {}

  connect(conn: TCPConnectionContext): void {
    conn.log(
      this.stateName,
      'connect',
      'error',
      'Cannot connect — socket is already listening for inbound connections',
    );
    throw new Error(
      `[TCPConnection/${this.stateName}] Cannot connect() a listening socket. It is bound to port ${this.port}.`,
    );
  }

  send(conn: TCPConnectionContext, data: string): void {
    conn.log(
      this.stateName,
      'send',
      'error',
      `Cannot send "${data}" — no peer established yet`,
    );
    throw new Error(
      `[TCPConnection/${this.stateName}] send() requires an established connection. Call accept() first.`,
    );
  }

  close(conn: TCPConnectionContext): void {
    conn.log(this.stateName, 'close', 'error', 'Use activeClose() to stop a listening socket');
    throw new Error(
      `[TCPConnection/${this.stateName}] Listening sockets cannot be closed this way.`,
    );
  }

  accept(conn: TCPConnectionContext): void {
    conn.log(
      this.stateName,
      'accept',
      'success',
      `Accepted incoming connection on port ${this.port}`,
    );
    // ListeningState knows to transition to EstablishedState
    conn.setState(new EstablishedState());
  }
}
