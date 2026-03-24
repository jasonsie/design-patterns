/**
 * TCP Connection — Utility Helpers
 *
 * Shared display utilities and the functional state machine used
 * in the example demos.
 */

import type {
  FunctionalTCPContext,
  StateName,
  StateHandlers,
} from '../types/index.js';

// ─── Display Helpers ──────────────────────────────────────────────────────────

/** Print a labelled section divider to stdout */
export function section(title: string): void {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  ${title}`);
  console.log('─'.repeat(60));
}

/**
 * Run fn() and swallow the error — printing a labelled "expected error" line.
 * Used to demonstrate illegal-transition handling without aborting the demo.
 */
export function tryOp(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    console.log(`  [expected error] ${label}: ${(err as Error).message}`);
  }
}

// ─── Functional State Machine ─────────────────────────────────────────────────

/** Create an illegal-operation handler that throws a descriptive error */
function illegalOp(
  fromState: StateName,
  operation: string,
  hint: string,
): (ctx: FunctionalTCPContext) => never {
  return (_ctx) => {
    throw new Error(
      `[FunctionalTCP/${fromState}] ${operation}() is illegal here. ${hint}`,
    );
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
        console.log(`[functional/closed  ] connect → established (host: ${ctx.remoteHost})`);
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

/** Dispatch connect through the state machine */
export function tcpConnect(ctx: FunctionalTCPContext): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.connect(ctx);
}

/** Dispatch send through the state machine */
export function tcpSend(ctx: FunctionalTCPContext, data: string): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.send(ctx, data);
}

/** Dispatch close through the state machine */
export function tcpClose(ctx: FunctionalTCPContext): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.close(ctx);
}

/** Dispatch accept through the state machine */
export function tcpAccept(ctx: FunctionalTCPContext): FunctionalTCPContext {
  return tcpStateMachine.get(ctx.currentState)!.accept(ctx);
}
