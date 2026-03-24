/**
 * utils/index.ts — Shared utility helpers for the HTTP client adapters and services.
 *
 * Three categories:
 *   1. URL helpers     — buildUrl(), serializeParams()
 *   2. Header helpers  — serializeHeaders()
 *   3. Display helpers — formatUserSummary(), formatPostSummary(), parseResponse()
 *
 * Pure functions only — no pattern classes, no side effects.
 */

import type { User, Post, HttpResponse } from '../types/index.js';

// ─── URL helpers ─────────────────────────────────────────────────────────────

/**
 * buildUrl — appends serialized query params to a base URL.
 *
 * Fetch has no native `params` support (unlike Axios), so FetchAdapter
 * calls this to convert HttpClientConfig.params into a query string.
 *
 * @example
 *   buildUrl('https://api.example.com/users', { role: 'admin', page: 1 })
 *   // → 'https://api.example.com/users?role=admin&page=1'
 */
export function buildUrl(
  url: string,
  params?: Record<string, string | number | boolean>,
): string {
  if (!params || Object.keys(params).length === 0) return url;
  const query = serializeParams(params);
  return `${url}?${query}`;
}

/**
 * serializeParams — converts a params object into a URL query string.
 *
 * Separated from buildUrl so adapters can use it independently
 * (e.g., when they need to construct the query string in a different step).
 *
 * @example
 *   serializeParams({ page: 2, limit: 10, active: true })
 *   // → 'page=2&limit=10&active=true'
 */
export function serializeParams(
  params: Record<string, string | number | boolean>,
): string {
  return new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)]),
  ).toString();
}

// ─── Header helpers ───────────────────────────────────────────────────────────

/**
 * serializeHeaders — converts a Fetch `Headers` object into a plain Record.
 *
 * HttpResponse<T> expects `headers: Record<string, string>`, but the native
 * Fetch API returns a `Headers` instance. This function bridges that gap.
 *
 * @example
 *   serializeHeaders(response.headers)
 *   // → { 'content-type': 'application/json', 'x-request-id': 'req-123' }
 */
export function serializeHeaders(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {};
  headers.forEach((value, key) => {
    result[key] = value;
  });
  return result;
}

// ─── Response helpers ─────────────────────────────────────────────────────────

/**
 * parseResponse — extracts just the data from an HttpResponse.
 *
 * A convenience wrapper for callers that only care about the payload
 * and don't need the status code or headers.
 */
export function parseResponse<T>(response: HttpResponse<T>): T {
  return response.data;
}

// ─── Display helpers (for demo output) ───────────────────────────────────────

/**
 * formatUserSummary — produces a human-readable string for a User.
 * Used in demo output — keeps display logic out of the service.
 */
export function formatUserSummary(user: User): string {
  return `  User [${user.id}] ${user.name} <${user.email}> (${user.role})`;
}

/**
 * formatPostSummary — produces a human-readable string for a Post.
 * Used in demo output — keeps display logic out of the service.
 */
export function formatPostSummary(post: Post): string {
  const preview = post.body.length > 60 ? `${post.body.slice(0, 57)}...` : post.body;
  return `  Post [${post.id}] "${post.title}" — ${preview}`;
}
