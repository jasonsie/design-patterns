/**
 * Utility helpers for the Middleware Pipeline demo.
 */

import type { HttpRequest, HttpResponse } from '../types/index.js';

/**
 * Print a labelled section header to stdout.
 */
export function printHeader(title: string): void {
  const width = 62;
  const pad = Math.max(0, width - title.length - 2);
  const left = Math.floor(pad / 2);
  const right = pad - left;
  console.log('╔' + '═'.repeat(width) + '╗');
  console.log('║' + ' '.repeat(left) + title + ' '.repeat(right) + '║');
  console.log('╚' + '═'.repeat(width) + '╝');
}

/**
 * Print a scenario divider with a label.
 */
export function printScenario(label: string): void {
  console.log(`\n${'─'.repeat(62)}`);
  console.log(label);
  console.log('─'.repeat(62));
}

/**
 * Pretty-print an HttpResponse.
 */
export function printResponse(response: HttpResponse | null): void {
  console.log('Response:', JSON.stringify(response, null, 2));
}

/**
 * Build a valid "create-user" POST request with a known Bearer token.
 */
export function makeValidRequest(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'POST',
    path: '/api/users',
    headers: { authorization: 'Bearer api-key-secret' },
    body: { username: 'alice', email: 'alice@example.com', age: 30 },
    ip: '203.0.113.10',
    ...overrides,
  };
}

/**
 * Build a request with no Authorization header.
 */
export function makeUnauthenticatedRequest(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'POST',
    path: '/api/users',
    headers: {},
    body: { username: 'bob', email: 'bob@example.com' },
    ip: '203.0.113.11',
    ...overrides,
  };
}
