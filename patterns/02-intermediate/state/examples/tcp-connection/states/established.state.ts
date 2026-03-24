/**
 * EstablishedState — ConcreteState
 *
 * Represents an active full-duplex TCP connection.
 *
 * Legal operations:
 *   send(data) — writes bytes to the connection
 *   close()    → transitions to ClosedState
 *
 * Illegal operations (throw):
 *   connect, accept
 *
 * In real TCP this corresponds to the ESTABLISHED state in RFC 793's
 * state machine — both sides have exchanged SYN/ACK.
 */

import type { TCPConnectionContext, TCPState } from '../types/index.js';
import { ClosedState } from './closed.state.js';

export class EstablishedState implements TCPState {
  readonly stateName = 'established';

  connect(conn: TCPConnectionContext): void {
    conn.log(this.stateName, 'connect', 'error', 'Already connected — cannot connect again');
    throw new Error(
      `[TCPConnection/${this.stateName}] connect() called on an already-established connection.`,
    );
  }

  send(conn: TCPConnectionContext, data: string): void {
    const preview = data.length > 40 ? `${data.slice(0, 40)}…` : data;
    conn.log(
      this.stateName,
      'send',
      'success',
      `Sent ${data.length} bytes: "${preview}"`,
    );
    // In production: write bytes to the TCP send buffer
  }

  close(conn: TCPConnectionContext): void {
    conn.log(
      this.stateName,
      'close',
      'success',
      'Initiating TCP FIN handshake — transitioning to Closed',
    );
    // EstablishedState knows to transition back to ClosedState
    conn.setState(new ClosedState());
  }

  accept(conn: TCPConnectionContext): void {
    conn.log(
      this.stateName,
      'accept',
      'error',
      'Cannot accept — connection is already established',
    );
    throw new Error(
      `[TCPConnection/${this.stateName}] accept() requires Listening state.`,
    );
  }
}
