/**
 * ApiService — the Director.
 *
 * The Director knows *how* to drive the builder through commonly-needed
 * sequences. It encodes reusable construction recipes so callers never have
 * to repeat the same withHeaders / withAuth / withTimeout chains at every
 * call site.
 *
 * The Director is optional — clients can always call the builder directly.
 * Its value emerges when the same multi-step sequence recurs across many
 * call sites (e.g., every authenticated request in this app needs bearer
 * auth + Accept + X-Client-Version + X-Request-Id).
 */

import type { HttpMethod, HttpRequest } from '../types/index.js';
import { HttpRequestBuilder } from '../builders/index.js';

export class ApiService {
  constructor(
    private readonly baseUrl: string,
    private readonly defaultToken: string,
    private readonly defaultTimeoutMs = 10_000,
  ) {}

  /**
   * Builds a fully-authenticated JSON API request.
   * Applies bearer auth, common tracing headers, and the standard timeout.
   */
  buildAuthenticatedRequest(path: string, method: HttpMethod = 'GET'): HttpRequest {
    return new HttpRequestBuilder()
      .withUrl(`${this.baseUrl}${path}`)
      .withMethod(method)
      .withHeaders({
        'Accept': 'application/json',
        'X-Client-Version': '2.1.0',
        'X-Request-Id': `req-${Date.now()}`,
      })
      .withAuth({ type: 'bearer', token: this.defaultToken })
      .withTimeout(this.defaultTimeoutMs)
      .build();
  }

  /**
   * Builds an unauthenticated public request (e.g., health-check, public feed).
   * No auth header, shorter timeout — suitable for lightweight probes.
   */
  buildPublicRequest(path: string): HttpRequest {
    return new HttpRequestBuilder()
      .withUrl(`${this.baseUrl}${path}`)
      .withMethod('GET')
      .withHeaders({ 'Accept': 'application/json' })
      .withTimeout(5_000)
      .build();
  }

  /**
   * Builds an authenticated POST with a JSON body.
   * Composes withBody + withAuth so callers supply only the path and payload.
   */
  buildPostRequest(path: string, body: unknown): HttpRequest {
    return new HttpRequestBuilder()
      .withUrl(`${this.baseUrl}${path}`)
      .withMethod('POST')
      .withHeaders({
        'Accept': 'application/json',
        'X-Request-Id': `req-${Date.now()}`,
      })
      .withAuth({ type: 'bearer', token: this.defaultToken })
      .withBody(body)
      .withTimeout(this.defaultTimeoutMs)
      .build();
  }
}
