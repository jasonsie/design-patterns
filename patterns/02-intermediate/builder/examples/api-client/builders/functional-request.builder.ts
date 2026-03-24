/**
 * FunctionalRequestBuilder — immutable functional variant.
 *
 * Each step returns a NEW builder snapshot rather than mutating state.
 * This allows branching from a shared base: two callers can extend the
 * same intermediate builder without interfering with each other.
 *
 * Use this variant when you need to pass partially-configured builders as
 * data, or when immutability is a hard requirement.
 */

import type { HttpMethod, HttpRequest } from '../types/index.js';

interface RequestConfig {
  readonly url?: string;
  readonly method?: HttpMethod;
  readonly headers?: Record<string, string>;
  readonly params?: Record<string, string>;
  readonly body?: unknown;
  readonly timeoutMs?: number;
}

export interface FunctionalRequestBuilder {
  withUrl(url: string): FunctionalRequestBuilder;
  withMethod(method: HttpMethod): FunctionalRequestBuilder;
  withHeaders(headers: Record<string, string>): FunctionalRequestBuilder;
  withParams(params: Record<string, string>): FunctionalRequestBuilder;
  withBody(body: unknown): FunctionalRequestBuilder;
  withTimeout(ms: number): FunctionalRequestBuilder;
  build(): HttpRequest;
}

export function createFunctionalRequest(initial: RequestConfig = {}): FunctionalRequestBuilder {
  const config: RequestConfig = { ...initial };

  return {
    withUrl: (url) => createFunctionalRequest({ ...config, url }),
    withMethod: (method) => createFunctionalRequest({ ...config, method }),
    withHeaders: (headers) =>
      createFunctionalRequest({ ...config, headers: { ...config.headers, ...headers } }),
    withParams: (params) =>
      createFunctionalRequest({ ...config, params: { ...config.params, ...params } }),
    withBody: (body) =>
      createFunctionalRequest({
        ...config,
        body,
        headers: { 'Content-Type': 'application/json', ...config.headers },
      }),
    withTimeout: (timeoutMs) => createFunctionalRequest({ ...config, timeoutMs }),

    build(): HttpRequest {
      if (!config.url) {
        throw new Error('createFunctionalRequest: url is required — call withUrl() before build()');
      }
      return Object.freeze({
        url: config.url,
        method: config.method ?? 'GET',
        headers: Object.freeze({ ...config.headers }),
        params: Object.freeze({ ...config.params }),
        body: config.body,
        auth: undefined,
        timeoutMs: config.timeoutMs ?? 30_000,
      });
    },
  };
}
