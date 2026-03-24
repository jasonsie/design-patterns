/**
 * Chain of Responsibility — Middleware Pipeline Example
 *
 * Demonstrates the full pipeline:
 *  1. Build a chain: Auth → RateLimit → Logging → Validation → BusinessLogic
 *  2. Valid request   — passes all handlers, receives 201 Created
 *  3. No auth header  — chain aborts at AuthHandler with 401 Unauthorized
 *  4. Rate limit hit  — chain aborts at RateLimitHandler with 429 Too Many Requests
 *  5. Missing field   — chain aborts at ValidationHandler with 400 Bad Request
 *
 * Also demonstrates the functional variant using composeMiddleware().
 *
 * Run:
 *   npx tsx patterns/chain-of-responsibility/examples/middleware-pipeline/index.ts
 */

import { buildOopPipeline, dispatchOop, buildFunctionalPipeline } from './services/index.js';
import {
  printHeader,
  printScenario,
  printResponse,
  makeValidRequest,
  makeUnauthenticatedRequest,
} from './utils/index.js';

async function main(): Promise<void> {
  printHeader('Chain of Responsibility — Middleware Pipeline');

  // ── OOP Variant ──────────────────────────────────────────────────────────────

  console.log('\n[OOP Variant]\n');

  const pipeline = buildOopPipeline(
    ['api-key-secret'], // accepted tokens
    5,                 // max requests per window
    60_000,            // 60-second window
  );

  // Scenario 1: Valid request (passes every handler)
  printScenario('Scenario 1: Valid request — all handlers pass');
  const r1 = dispatchOop(pipeline, makeValidRequest());
  printResponse(r1);

  // Scenario 2: No Authorization header — aborts at AuthHandler (401)
  printScenario('Scenario 2: Missing auth header — chain aborts at step 1 (401)');
  const r2 = dispatchOop(pipeline, makeUnauthenticatedRequest());
  printResponse(r2);

  // Scenario 3: Rate limit exceeded — aborts at RateLimitHandler (429)
  //   The pipeline was seeded with maxRequests=5. We exhaust the quota
  //   by sending 5 valid requests from the same IP, then send a 6th.
  printScenario('Scenario 3: Rate limit exceeded — chain aborts at step 2 (429)');
  const spammerIp = '10.0.0.99';
  for (let i = 1; i <= 5; i++) {
    const r = dispatchOop(pipeline, makeValidRequest({ ip: spammerIp }));
    console.log(`  Request ${i}: status=${r?.statusCode}`);
  }
  const blocked = dispatchOop(pipeline, makeValidRequest({ ip: spammerIp }));
  console.log(`  Request 6 (blocked): status=${blocked?.statusCode}`);
  printResponse(blocked);

  // Scenario 4: Body missing required "email" field — aborts at ValidationHandler (400)
  printScenario('Scenario 4: Missing "email" field — chain aborts at step 4 (400)');
  const r4 = dispatchOop(
    pipeline,
    makeValidRequest({ body: { username: 'charlie' } }),
  );
  printResponse(r4);

  // ── Functional Variant ────────────────────────────────────────────────────────

  console.log('\n\n[Functional Variant — composeMiddleware()]\n');

  const fnPipeline = buildFunctionalPipeline(['api-key-secret'], 10);

  printScenario('Functional Scenario 1: Valid request');
  const fr1 = fnPipeline(makeValidRequest());
  printResponse(fr1);

  printScenario('Functional Scenario 2: No auth header — aborts at auth middleware (401)');
  const fr2 = fnPipeline(makeUnauthenticatedRequest());
  printResponse(fr2);

  // ── Key Observations ──────────────────────────────────────────────────────────

  console.log('\n');
  printHeader('Key Observations');
  console.log([
    '',
    '  - Each handler only knows its immediate next handler.',
    '  - Short-circuiting stops the chain without a central coordinator;',
    '    each handler decides independently whether to continue.',
    '  - Adding a new handler (e.g. CORSHandler, CacheHandler) requires',
    '    no changes to any existing handler.',
    '  - The functional variant (composeMiddleware) is more composable',
    '    for pipelines built at runtime from user-supplied middleware.',
    '',
  ].join('\n'));
}

main().catch(console.error);
