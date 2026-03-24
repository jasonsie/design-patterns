/**
 * ClosedState — ConcreteState
 *
 * Represents a socket that has not yet been connected.
 *
 * Legal operations:
 *   connect() → transitions to EstablishedState
 *
 * Illegal operations (throw):
 *   send, close, accept
 *
 * This mirrors the BSD socket model: a freshly created socket is in the
 * CLOSED state before any bind/connect/listen calls.
 */

import type { TCPConnectionContext, TCPState } from '../types/index.js';
import { EstablishedState } from './established.state.js';

export class ClosedState implements TCPState {
  readonly stateName = 'closed';

  connect(conn: TCPConnectionContext): void {
    conn.log(
      this.stateName,
      'connect',
      'success',
      `Initiating connection to ${conn.getRemoteHost()}`,
    );
    // ClosedState knows to transition to EstablishedState
    conn.setState(new EstablishedState());
  }

  send(conn: TCPConnectionContext, data: string): void {
    conn.log(
      this.stateName,
      'send',
      'error',
      `Cannot send "${data}" — connection is not established`,
    );
    throw new Error(
      `[TCPConnection/${this.stateName}] send() called on a closed connection. Call connect() first.`,
    );
  }

  close(conn: TCPConnectionContext): void {
    conn.log(this.stateName, 'close', 'error', 'Cannot close — connection is already closed');
    throw new Error(
      `[TCPConnection/${this.stateName}] close() called on an already-closed connection.`,
    );
  }

  accept(conn: TCPConnectionContext): void {
    conn.log(
      this.stateName,
      'accept',
      'error',
      'Cannot accept — not in listening mode. Call listen() first.',
    );
    throw new Error(
      `[TCPConnection/${this.stateName}] accept() requires the socket to be in Listening state.`,
    );
  }
}
