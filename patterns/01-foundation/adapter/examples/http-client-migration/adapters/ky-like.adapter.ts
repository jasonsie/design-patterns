/**
 * ky-like.adapter.ts
 *
 * Concrete Adapter: wraps a ky-like HTTP client to match the HttpClient (Target) interface.
 *
 * Ky (https://github.com/sindresorhus/ky) is a modern fetch-based HTTP library with
 * a fluent, chainable API. Its interface is incompatible with HttpClient in key ways:
 *   - ky.get(url).json<T>() — the JSON parse is a chained call, not awaited separately
 *   - ky uses a `prefixUrl` option (not baseURL) and expects relative URLs without a leading slash
 *   - Config is passed as a second argument but uses `searchParams` instead of `params`
 *   - ky throws an HTTPError on non-2xx (custom error class, not HttpClientError)
 *
 * This adapter demonstrates the third-party library case: you cannot change ky's API,
 * so you write an adapter that makes it look identical to FetchAdapter from ApiService's perspective.
 *
 * Interface translation performed:
 *   HttpClientConfig.params  → URLSearchParams (ky uses `searchParams`)
 *   HttpClientConfig.timeout → AbortSignal via `signal` option
 *   ky JSON response         → HttpResponse<T>
 *   HTTPError                → HttpClientError
 */

import { HttpClientError } from '../types/index.js';
import type { HttpClient, HttpClientConfig, HttpResponse } from '../types/index.js';

// ─── Ky-like interface (simulates ky's actual API surface) ────────────────────

/**
 * KyRequestOptions — ky's native config type.
 *
 * The key differences from HttpClientConfig:
 *   - `searchParams` instead of `params`
 *   - `signal` instead of `timeout` (caller must create AbortSignal)
 *   - `json` field for the request body (not `body`)
 *   - No `baseURL` — ky uses `prefixUrl` set at instance creation time
 */
export interface KyRequestOptions {
  headers?: Record<string, string>;
  searchParams?: URLSearchParams | Record<string, string | number | boolean>;
  signal?: AbortSignal;
  json?: unknown;
}

/**
 * KyResponsePromise — ky's chainable response promise.
 *
 * Unlike fetch which returns a Response, ky returns a custom promise-like object
 * with shorthand methods for consuming the response body in different formats.
 */
export interface KyResponsePromise {
  json<T>(): Promise<T>;
  text(): Promise<string>;
  /** The underlying fetch Response (for status code, headers, etc.) */
  readonly response: Promise<Response>;
}

/**
 * KyInstance — the ky instance interface (what ky.create() returns).
 *
 * Each method returns a KyResponsePromise for fluent consumption.
 */
export interface KyInstance {
  get(url: string, options?: KyRequestOptions): KyResponsePromise;
  post(url: string, options?: KyRequestOptions): KyResponsePromise;
  put(url: string, options?: KyRequestOptions): KyResponsePromise;
  delete(url: string, options?: KyRequestOptions): KyResponsePromise;
}

/**
 * HTTPError — ky's error type for non-2xx responses.
 * Carries the full Response object (unlike HttpClientError which carries a status code).
 */
export class HTTPError extends Error {
  constructor(
    public readonly response: Response,
    message?: string,
  ) {
    super(message ?? `HTTP Error ${response.status}`);
    this.name = 'HTTPError';
  }
}

// ─── KyLikeAdapter ────────────────────────────────────────────────────────────

/**
 * KyLikeAdapter — Concrete Object Adapter.
 *
 * Wraps a KyInstance (the Adaptee) to conform to HttpClient (the Target).
 *
 * This is the most illustrative adapter in the set because ky's fluent API
 * (.json<T>() chaining, searchParams) requires non-trivial translation.
 * Yet from ApiService's perspective, it is completely invisible —
 * ApiService calls the same .get<T>(url, config) it always has.
 *
 * This demonstrates that EVEN a library with a fundamentally different
 * API style can be adapted to the Target interface without changing
 * a single line of the calling code.
 */
export class KyLikeAdapter implements HttpClient {
  constructor(private readonly ky: KyInstance) {}

  async get<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const options = toKyOptions(config);
    console.log(`  [KyLikeAdapter] translating GET ${url} → KyInstance`);
    const responsePromise = this.ky.get(url, options);
    return fromKyResponse<T>(responsePromise);
  }

  async post<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const options: KyRequestOptions = { ...toKyOptions(config), json: body };
    console.log(`  [KyLikeAdapter] translating POST ${url} → KyInstance`);
    const responsePromise = this.ky.post(url, options);
    return fromKyResponse<T>(responsePromise);
  }

  async put<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const options: KyRequestOptions = { ...toKyOptions(config), json: body };
    console.log(`  [KyLikeAdapter] translating PUT ${url} → KyInstance`);
    const responsePromise = this.ky.put(url, options);
    return fromKyResponse<T>(responsePromise);
  }

  async delete<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const options = toKyOptions(config);
    console.log(`  [KyLikeAdapter] translating DELETE ${url} → KyInstance`);
    const responsePromise = this.ky.delete(url, options);
    return fromKyResponse<T>(responsePromise);
  }
}

// ─── Translation helpers (private to this adapter) ───────────────────────────

/**
 * Translate HttpClientConfig → KyRequestOptions.
 *
 * Key translation:
 *   - params (Record<string, ...>) → searchParams (URLSearchParams)
 *   - timeout (number ms) → signal (AbortSignal via AbortController)
 */
function toKyOptions(config: HttpClientConfig): KyRequestOptions {
  const options: KyRequestOptions = {};

  if (config.headers) {
    options.headers = config.headers;
  }

  if (config.params && Object.keys(config.params).length > 0) {
    // Translation: params Record → URLSearchParams (ky's native format)
    options.searchParams = new URLSearchParams(
      Object.entries(config.params).map(([k, v]) => [k, String(v)]),
    );
  }

  if (config.timeout) {
    // Translation: timeout ms → AbortSignal
    const controller = new AbortController();
    setTimeout(() => controller.abort(), config.timeout);
    options.signal = controller.signal;
  }

  return options;
}

/**
 * Consume a KyResponsePromise and produce an HttpResponse<T>.
 *
 * Key translation:
 *   - KyResponsePromise.json<T>() → data
 *   - KyResponsePromise.response → status + headers
 *   - HTTPError → HttpClientError
 */
async function fromKyResponse<T>(responsePromise: KyResponsePromise): Promise<HttpResponse<T>> {
  try {
    // ky's fluent API: consume JSON and the response object in parallel
    const [data, response] = await Promise.all([
      responsePromise.json<T>(),
      responsePromise.response,
    ]);

    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => { headers[key] = value; });

    return { data, status: response.status, headers };
  } catch (error) {
    if (error instanceof HTTPError) {
      throw new HttpClientError(
        `HTTP ${error.response.status}: ${error.response.statusText}`,
        error.response.status,
        `HTTP_${error.response.status}`,
      );
    }
    if (error instanceof HttpClientError) throw error;
    throw new HttpClientError(
      error instanceof Error ? error.message : 'Network error',
      0,
      'NETWORK_ERROR',
    );
  }
}

// ─── KyInstance factory (simulates ky.create()) ───────────────────────────────

/**
 * createKyInstance — creates a simulated ky instance for demo/testing.
 *
 * In a real project this would be:
 *   import ky from 'ky';
 *   const kyInstance = ky.create({ prefixUrl: 'https://api.example.com' });
 *
 * Here we simulate ky's behavior without adding a real dependency.
 */
export function createKyInstance(
  baseURL: string,
  fetchFn: typeof fetch = globalThis.fetch,
): KyInstance {
  function kyRequest(method: string, url: string, options: KyRequestOptions = {}): KyResponsePromise {
    // Build URL with searchParams (ky's native format)
    let fullUrl = `${baseURL}/${url.replace(/^\//, '')}`;
    if (options.searchParams) {
      const params = options.searchParams instanceof URLSearchParams
        ? options.searchParams
        : new URLSearchParams(
            Object.entries(options.searchParams).map(([k, v]) => [k, String(v)]),
          );
      fullUrl = `${fullUrl}?${params.toString()}`;
    }

    const init: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers,
      },
      signal: options.signal,
      body: options.json !== undefined ? JSON.stringify(options.json) : undefined,
    };

    // ky returns a "response promise" — a Promise with extra methods
    // We simulate this with a plain object that has the required methods.
    const rawResponsePromise = fetchFn(fullUrl, init);

    const responsePromise: KyResponsePromise = {
      async json<T>(): Promise<T> {
        const response = await rawResponsePromise;
        if (!response.ok) {
          throw new HTTPError(response);
        }
        return response.json() as Promise<T>;
      },
      async text(): Promise<string> {
        const response = await rawResponsePromise;
        if (!response.ok) {
          throw new HTTPError(response);
        }
        return response.text();
      },
      get response(): Promise<Response> {
        return rawResponsePromise;
      },
    };

    return responsePromise;
  }

  return {
    get: (url, options) => kyRequest('GET', url, options),
    post: (url, options) => kyRequest('POST', url, options),
    put: (url, options) => kyRequest('PUT', url, options),
    delete: (url, options) => kyRequest('DELETE', url, options),
  };
}
