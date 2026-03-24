/**
 * Utility helpers for the api-client example.
 */

import type { HttpRequest } from '../types/index.js';

/**
 * Prints a human-readable summary of an HttpRequest to stdout.
 * Only shows optional fields (params, body) when they have content.
 */
export function printRequest(label: string, req: HttpRequest): void {
  console.log(`\n  [${label}]`);
  console.log(`    url:       ${req.url}`);
  console.log(`    method:    ${req.method}`);
  console.log(`    auth:      ${req.auth ? req.auth.type : 'none'}`);
  console.log(`    headers:   ${JSON.stringify(req.headers)}`);
  if (Object.keys(req.params).length > 0) {
    console.log(`    params:    ${JSON.stringify(req.params)}`);
  }
  if (req.body !== undefined) {
    console.log(`    body:      ${JSON.stringify(req.body)}`);
  }
  console.log(`    timeoutMs: ${req.timeoutMs}`);
}

/**
 * Returns a stable fake "now" timestamp for deterministic demo output.
 * (Avoids ever-changing req-{Date.now()} values in printed headers.)
 */
export function demoTimestamp(): number {
  return 1_700_000_000_000;
}
