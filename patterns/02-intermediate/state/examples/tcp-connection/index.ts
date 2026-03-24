/**
 * State Pattern — TCP Connection Example
 *
 * Demonstrates the State pattern with a simulated TCP connection object.
 * Five scenarios:
 *   1. Client connection (connect → send → close)
 *   2. Illegal transitions produce meaningful errors
 *   3. Server socket path (Listening → Established → Closed)
 *   4. Direct state injection (restoring from a snapshot)
 *   5. Functional immutable state machine
 *
 * Run: npx tsx patterns/state/examples/tcp-connection/index.ts
 */

import { TCPConnectionService } from './services/index.js';
import { ListeningState, EstablishedState } from './states/index.js';
import {
  section,
  tryOp,
  createFunctionalTCP,
  tcpConnect,
  tcpSend,
  tcpClose,
} from './utils/index.js';

// ─── Main ──────────────────────────────────────────────────────────────────────

function main(): void {
  console.log('══════════════════════════════════════════════════════════════');
  console.log('  State Pattern Demo — TCP Connection');
  console.log('══════════════════════════════════════════════════════════════');

  // ── Example 1: Client Connection ─────────────────────────────────────────

  section('Example 1 — Client TCP Connection (connect → send → close)');

  const clientConn = new TCPConnectionService('api.example.com:443');

  console.log(`Initial state: ${clientConn.getStateName()}`);

  clientConn.connect();
  console.log(`After connect: ${clientConn.getStateName()}`);

  clientConn.send('GET /health HTTP/1.1\r\nHost: api.example.com\r\n\r\n');
  clientConn.send('Authorization: Bearer eyJ0...');

  console.log(`Before close: ${clientConn.getStateName()}`);
  clientConn.close();
  console.log(`After close:  ${clientConn.getStateName()}`);

  // ── Example 2: Illegal Transitions ───────────────────────────────────────

  section('Example 2 — Illegal Transitions Produce Meaningful Errors');

  const conn2 = new TCPConnectionService('db.internal:5432');
  console.log(`State: ${conn2.getStateName()}`);

  tryOp('send while closed',  () => conn2.send('SELECT 1'));
  tryOp('close while closed', () => conn2.close());
  tryOp('accept while closed', () => conn2.accept());

  conn2.connect();
  console.log(`\nState after connect: ${conn2.getStateName()}`);

  tryOp('connect again (already established)', () => conn2.connect());
  tryOp('accept on established socket',        () => conn2.accept());

  // ── Example 3: Server Socket (Listening path) ─────────────────────────────

  section('Example 3 — Server Socket (Listening → Established → Closed)');

  const serverConn = new TCPConnectionService('0.0.0.0:8080', new ListeningState(8080));
  console.log(`Initial state: ${serverConn.getStateName()}`);

  tryOp('connect while listening', () => serverConn.connect());
  tryOp('send while listening',    () => serverConn.send('HTTP/1.1 200 OK'));

  serverConn.accept();
  console.log(`\nAfter accept: ${serverConn.getStateName()}`);

  serverConn.send('HTTP/1.1 200 OK\r\nContent-Length: 13\r\n\r\nHello, World!');
  serverConn.close();
  console.log(`After close: ${serverConn.getStateName()}`);

  // ── Example 4: Direct State Injection ────────────────────────────────────

  section('Example 4 — Direct State Injection (setState for advanced use)');

  // Start in Established without going through connect()
  // Useful when restoring a connection from a serialised snapshot
  const restoredConn = new TCPConnectionService('cache.internal:6379', new EstablishedState());
  console.log(`Restored state: ${restoredConn.getStateName()}`);

  restoredConn.send('PING');
  restoredConn.send('GET mykey');
  restoredConn.close();
  console.log(`Final state: ${restoredConn.getStateName()}`);

  // ── Example 5: Functional Variant ─────────────────────────────────────────

  section('Example 5 — Functional State Machine (immutable transitions)');

  let ctx = createFunctionalTCP('queue.internal:5672');
  console.log(`Initial state: ${ctx.currentState}`);

  ctx = tcpConnect(ctx);
  console.log(`After connect: ${ctx.currentState}`);

  ctx = tcpSend(ctx, 'CONNECT\n');
  ctx = tcpSend(ctx, 'SUBSCRIBE /queue/events\n');
  ctx = tcpSend(ctx, 'ACK 42\n');
  console.log(`Messages in flight: ${ctx.sentMessages.length}`);

  ctx = tcpClose(ctx);
  console.log(`After close: ${ctx.currentState}, messages cleared: ${ctx.sentMessages.length === 0}`);

  // ── Key Observations ──────────────────────────────────────────────────────

  section('Key Observations');

  console.log(`
  1. TCPConnectionService has NO if/switch — all branching is in the state objects.
  2. Each state permits exactly the operations valid in that state.
  3. State objects know each other: ClosedState transitions to EstablishedState,
     EstablishedState transitions back to ClosedState. This is what makes
     State different from Strategy — strategies do not reference each other.
  4. Adding a new state (e.g. TIME_WAIT, SYN_SENT) requires only:
       • A new class implementing TCPState in states/
       • Updating the ConcreteStates that transition TO the new state
       • Zero changes to TCPConnectionService itself
  5. Functional variant: state machine as a Map — all transitions are data.
     Operations return new context objects — no mutation.
`);
}

main();
