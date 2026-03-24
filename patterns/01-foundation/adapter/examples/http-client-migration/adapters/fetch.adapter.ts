/**
 * fetch.adapter.ts
 *
 * Concrete Adapter: wraps the native Fetch API to match the HttpClient (Target) interface.
 *
 * This is the DESTINATION adapter in the migration scenario — the new implementation
 * that call sites should eventually all use. It uses the browser/Node native fetch(),
 * which means no external dependency.
 *
 * Interface translation performed:
 *   HttpClientConfig.params  → URL query string  (Fetch has no native params)
 *   HttpClientConfig.timeout → AbortController   (Fetch has no native timeout)
 *   Response (Fetch)         → HttpResponse<T>   (parse .json(), extract headers)
 *   TypeError / DOMException → HttpClientError   (normalize error shape)
 */

import { buildUrl, serializeHeaders } from '../utils/index.js';
import { HttpClientError } from '../types/index.js';
import type { HttpClient, HttpClientConfig, HttpResponse } from '../types/index.js';

/**
 * FetchAdapter — Concrete Object Adapter.
 *
 * Composition: this.fetchFn is the Adaptee (native fetch or any compatible implementation).
 * By accepting a `fetchFn` in the constructor, the adapter supports:
 *   - Native browser/Node fetch
 *   - node-fetch, undici, cross-fetch polyfills
 *   - Mock fetch functions in tests
 *
 * This is why Object Adapter is preferred over Class Adapter in TypeScript:
 * we can swap the adaptee at construction time without changing any code.
 */
export class FetchAdapter implements HttpClient {
  constructor(
    private readonly baseURL: string = '',
    /** Injected fetch implementation — defaults to globalThis.fetch */
    private readonly fetchFn: typeof fetch = globalThis.fetch,
  ) {}

  async get<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    return this.request<T>('GET', url, undefined, config);
  }

  async post<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    return this.request<T>('POST', url, body, config);
  }

  async put<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    return this.request<T>('PUT', url, body, config);
  }

  async delete<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    return this.request<T>('DELETE', url, undefined, config);
  }

  /**
   * Core adapter method — all translations happen here.
   *
   * The pattern is clear:
   *   1. Translate TARGET config → ADAPTEE format (RequestInit)
   *   2. Call the ADAPTEE (fetch)
   *   3. Translate ADAPTEE response → TARGET format (HttpResponse<T>)
   *   4. Translate ADAPTEE errors → TARGET errors (HttpClientError)
   */
  private async request<T>(
    method: string,
    url: string,
    body: unknown,
    config: HttpClientConfig,
  ): Promise<HttpResponse<T>> {
    // Translation 1: params → query string
    const fullUrl = buildUrl(`${this.baseURL}${url}`, config.params);

    // Translation 2: timeout → AbortController
    const controller = new AbortController();
    const timeoutId = config.timeout
      ? setTimeout(() => controller.abort(), config.timeout)
      : null;

    // Translation 3: HttpClientConfig → RequestInit
    const init: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...config.headers,
      },
      signal: controller.signal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    };

    console.log(`  [FetchAdapter] ${method} ${fullUrl}`);

    try {
      const response = await this.fetchFn(fullUrl, init);
      if (timeoutId) clearTimeout(timeoutId);

      // Translation 4: non-2xx → HttpClientError
      if (!response.ok) {
        throw new HttpClientError(
          `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          `HTTP_${response.status}`,
        );
      }

      // Translation 5: Response → HttpResponse<T>
      const data = response.status === 204
        ? ({} as T)
        : (await response.json() as T);

      return {
        data,
        status: response.status,
        headers: serializeHeaders(response.headers),
      };
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      if (error instanceof HttpClientError) throw error;

      // Translation 6: DOMException(AbortError) → HttpClientError with TIMEOUT code
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new HttpClientError(
          `Request to ${url} timed out after ${config.timeout}ms`,
          408,
          'TIMEOUT',
        );
      }

      // Translation 7: other errors (network failure, etc.) → HttpClientError
      throw new HttpClientError(
        error instanceof Error ? error.message : 'Network error',
        0,
        'NETWORK_ERROR',
      );
    }
  }
}
