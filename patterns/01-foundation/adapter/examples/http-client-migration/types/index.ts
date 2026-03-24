/**
 * types/index.ts — Domain interfaces for the HTTP client migration example.
 *
 * Zero implementation logic here. All contracts that the adapters and services depend on.
 *
 * Target interface: HttpClient
 * Adaptee types:    AxiosConfig, AxiosResponse (what the old library returns)
 * Shared types:     HttpClientConfig, HttpResponse, HttpClientError
 */

// ─── Target interface (HttpClient) ───────────────────────────────────────────

/**
 * HttpClient — the Target interface.
 *
 * This is the stable abstraction every call site in the application depends on.
 * It is deliberately designed to be library-agnostic:
 *   - No Axios-specific config keys (no `baseURL` inside the method call — it's
 *     set on the adapter instance)
 *   - No `Response` object or `.json()` calls — the adapter handles parsing
 *   - `params` is first-class because it's always needed, even though Fetch
 *     doesn't support it natively (the adapter must translate)
 *
 * Any adapter (Fetch, Axios, superagent, ky, mock) that satisfies this interface
 * can be injected into ApiService without changing a single call site.
 */
export interface HttpClient {
  get<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  post<T>(url: string, body: unknown, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  put<T>(url: string, body: unknown, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  delete<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>>;
}

// ─── Unified request configuration (Target side) ─────────────────────────────

/**
 * HttpClientConfig — the single config type for all HttpClient methods.
 *
 * Adapters are responsible for translating this into their native library's config.
 */
export interface HttpClientConfig {
  /** HTTP headers to include in the request */
  headers?: Record<string, string>;
  /** Query parameters — serialized as ?key=value by the adapter */
  params?: Record<string, string | number | boolean>;
  /** Timeout in milliseconds (Fetch translates this to AbortController) */
  timeout?: number;
}

/**
 * HttpResponse<T> — the unified response envelope.
 *
 * Every adapter must produce this shape. Axios's .data wrapper is stripped.
 * Fetch's Response object is fully consumed. The caller only ever sees this.
 */
export interface HttpResponse<T> {
  data: T;
  status: number;
  headers: Record<string, string>;
}

/**
 * HttpClientError — normalized error class.
 *
 * All adapters must catch their native errors (AxiosError, TypeError, DOMException)
 * and convert them to this common shape so ApiService error handling works
 * regardless of the underlying implementation.
 */
export class HttpClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'HttpClientError';
  }
}

// ─── Adaptee types (AxiosLegacy — the old library's interface) ────────────────

/**
 * AxiosConfig — the OLD library's request config type.
 *
 * Structurally similar to HttpClientConfig, but semantically it belongs to
 * the Adaptee (AxiosLegacy). The adapter translates HttpClientConfig → AxiosConfig.
 */
export interface AxiosConfig {
  headers?: Record<string, string>;
  timeout?: number;
  params?: Record<string, string | number | boolean>;
}

/**
 * AxiosResponse<T> — what AxiosLegacy returns.
 *
 * Note the `statusText` field and the `data` wrapper — both absent in HttpResponse<T>.
 * The AxiosLegacyAdapter must strip this down to HttpResponse<T>.
 */
export interface AxiosResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
}

/**
 * Domain models — the actual API data shapes.
 * These are completely independent of the HTTP transport layer.
 */
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'member' | 'viewer';
}

export interface Post {
  id: string;
  title: string;
  body: string;
  authorId: string;
}

export interface ApiErrorResponse {
  error: string;
  message: string;
  statusCode: number;
}
