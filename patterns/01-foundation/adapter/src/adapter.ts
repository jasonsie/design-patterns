/**
 * Adapter Pattern — HTTP Client Migration Domain
 *
 * Intent (GoF): Convert the interface of a class into another interface clients
 * expect. Adapter lets classes work together that couldn't otherwise because of
 * incompatible interfaces.
 *
 * Also known as: Wrapper
 *
 * This file demonstrates BOTH variants GoF describes:
 *
 *   1. Object Adapter (composition)  — Adapter HAS-A Adaptee
 *      Preferred in TypeScript. Works with any adaptee, including subclasses.
 *
 *   2. Class Adapter (inheritance)   — Adapter IS-A both Target and Adaptee
 *      Limited in TypeScript (no true multiple inheritance). Shown using a mixin
 *      approach. Binds to a specific Adaptee class at compile time.
 *
 * Participants:
 *   Target    : HttpClient          — the interface clients depend on
 *   Adaptee   : AxiosLegacy         — existing class with incompatible interface
 *   Adapter   : FetchAdapter        — Object Adapter wrapping native fetch()
 *               AxiosLegacyAdapter  — Object Adapter wrapping AxiosLegacy
 *               AxiosLegacyClassAdapter — Class Adapter via mixin
 *   Client    : ApiService          — uses only HttpClient, never concrete adapters
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

/** Unified request configuration — the Target's config type */
export interface HttpClientConfig {
  headers?: Record<string, string>;
  /** Query parameters — Fetch doesn't handle these natively; adapters must serialize */
  params?: Record<string, string | number | boolean>;
  /** Request timeout in ms — Fetch requires AbortController; Axios has native support */
  timeout?: number;
  baseURL?: string;
}

/** Unified response envelope — normalizes across Axios response wrapper and Fetch Response */
export interface HttpResponse<T> {
  data: T;
  status: number;
  headers: Record<string, string>;
}

/** Normalized HTTP error — adapters convert library-specific errors to this shape */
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

// ─── Target interface ─────────────────────────────────────────────────────────

/**
 * HttpClient — the Target.
 *
 * This is the stable interface every call site (ApiService, etc.) depends on.
 * It is designed independently of any HTTP library.
 *
 * The ONLY interface the rest of the application ever imports.
 */
export interface HttpClient {
  get<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  post<T>(url: string, body: unknown, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  put<T>(url: string, body: unknown, config?: HttpClientConfig): Promise<HttpResponse<T>>;
  delete<T>(url: string, config?: HttpClientConfig): Promise<HttpResponse<T>>;
}

// ─── Adaptee: AxiosLegacy ────────────────────────────────────────────────────

/**
 * AxiosLegacy — the Adaptee.
 *
 * Simulates an older Axios-based HTTP client with its own incompatible interface:
 * - config lives in an AxiosConfig object (not HttpClientConfig)
 * - responses come back as AxiosResponse<T> (with a .data wrapper)
 * - errors are AxiosError (with .response.status, not .status)
 * - no built-in params serialization abstraction at this level
 *
 * This represents the EXISTING code we can't (or won't) rewrite.
 * The Adapter's job is to make it look like HttpClient.
 */
export interface AxiosConfig {
  headers?: Record<string, string>;
  timeout?: number;
  params?: Record<string, string | number | boolean>;
}

export interface AxiosResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
}

export class AxiosError extends Error {
  constructor(
    message: string,
    public readonly response?: { status: number; data: unknown },
  ) {
    super(message);
    this.name = 'AxiosError';
  }
}

/**
 * AxiosLegacy — the concrete Adaptee class.
 *
 * Imagine this was written before HttpClient was defined.
 * It uses Axios-specific types, lifecycle hooks, and error shapes.
 * We cannot change it (or it's too risky to change it wholesale).
 */
export class AxiosLegacy {
  constructor(private readonly baseURL: string = '') {}

  /** Axios-specific GET — returns AxiosResponse, not HttpResponse */
  async get<T>(url: string, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    // In production: calls axios.get(). Here we simulate the behavior.
    console.log(`[AxiosLegacy] GET ${this.baseURL}${url}`, config);
    // Simulate a successful response
    return {
      data: { id: '1', name: 'Legacy User' } as unknown as T,
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
    };
  }

  /** Axios-specific POST — accepts data directly, not body */
  async post<T>(url: string, data: unknown, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    console.log(`[AxiosLegacy] POST ${this.baseURL}${url}`, { data, config });
    return {
      data: data as unknown as T,
      status: 201,
      statusText: 'Created',
      headers: { 'content-type': 'application/json' },
    };
  }

  /** Axios-specific PUT */
  async put<T>(url: string, data: unknown, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    console.log(`[AxiosLegacy] PUT ${this.baseURL}${url}`, { data, config });
    return {
      data: data as unknown as T,
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
    };
  }

  /** Axios-specific DELETE — different parameter naming from HttpClient */
  async delete<T>(url: string, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    console.log(`[AxiosLegacy] DELETE ${this.baseURL}${url}`, config);
    return {
      data: {} as unknown as T,
      status: 204,
      statusText: 'No Content',
      headers: {},
    };
  }
}

// ─── VARIANT 1: Object Adapter (composition) ─────────────────────────────────

/**
 * FetchAdapter — Object Adapter.
 *
 * Wraps the native fetch() API to conform to the HttpClient (Target) interface.
 *
 * Translations performed:
 *   - HttpClientConfig.params → URL query string (Fetch has no native params)
 *   - HttpClientConfig.timeout → AbortController + setTimeout (Fetch has no timeout)
 *   - Response.json() → HttpResponse<T>.data
 *   - Non-2xx status → throws HttpClientError
 *
 * Why Object Adapter (not Class Adapter):
 *   - fetch() is a function, not a class — composition is the only option
 *   - The adapter can accept any fetch-compatible function (native, polyfill, mock)
 *   - Tests can inject a mock fetch — no real network required
 */
export class FetchAdapter implements HttpClient {
  constructor(
    private readonly baseURL: string = '',
    /** Inject a custom fetch implementation (for testing or polyfills) */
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
   * Core translation method.
   * Converts HttpClientConfig → RequestInit and Response → HttpResponse<T>.
   */
  private async request<T>(
    method: string,
    url: string,
    body: unknown,
    config: HttpClientConfig,
  ): Promise<HttpResponse<T>> {
    // Translate: params → query string
    const fullUrl = buildUrl(`${this.baseURL}${url}`, config.params);

    // Translate: timeout → AbortController
    const controller = new AbortController();
    const timeoutId = config.timeout
      ? setTimeout(() => controller.abort(), config.timeout)
      : null;

    const init: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
      },
      signal: controller.signal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    };

    try {
      const response = await this.fetchFn(fullUrl, init);

      if (timeoutId) clearTimeout(timeoutId);

      if (!response.ok) {
        throw new HttpClientError(
          `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          `HTTP_${response.status}`,
        );
      }

      // Translate: Response → HttpResponse<T>
      const data = response.status === 204 ? ({} as T) : await response.json() as T;
      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => { headers[key] = value; });

      return { data, status: response.status, headers };
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      if (error instanceof HttpClientError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new HttpClientError('Request timed out', 408, 'TIMEOUT');
      }
      throw new HttpClientError(
        error instanceof Error ? error.message : 'Unknown fetch error',
        0,
        'FETCH_ERROR',
      );
    }
  }
}

/**
 * AxiosLegacyAdapter — Object Adapter.
 *
 * Wraps AxiosLegacy (the Adaptee) to conform to HttpClient (the Target).
 *
 * This is the migration adapter: it lets legacy services that haven't been
 * updated yet continue using AxiosLegacy under the hood, while calling code
 * only ever sees the HttpClient interface.
 *
 * Translations performed:
 *   - HttpClientConfig → AxiosConfig (field renaming, same structure)
 *   - AxiosResponse<T>.data → HttpResponse<T>.data (unwrap the envelope)
 *   - AxiosError → HttpClientError (normalize error shapes)
 */
export class AxiosLegacyAdapter implements HttpClient {
  constructor(private readonly axiosLegacy: AxiosLegacy) {}

  async get<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      const response = await this.axiosLegacy.get<T>(url, toAxiosConfig(config));
      return toHttpResponse(response);
    } catch (error) {
      throw normalizeAxiosError(error);
    }
  }

  async post<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      const response = await this.axiosLegacy.post<T>(url, body, toAxiosConfig(config));
      return toHttpResponse(response);
    } catch (error) {
      throw normalizeAxiosError(error);
    }
  }

  async put<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      const response = await this.axiosLegacy.put<T>(url, body, toAxiosConfig(config));
      return toHttpResponse(response);
    } catch (error) {
      throw normalizeAxiosError(error);
    }
  }

  async delete<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      const response = await this.axiosLegacy.delete<T>(url, toAxiosConfig(config));
      return toHttpResponse(response);
    } catch (error) {
      throw normalizeAxiosError(error);
    }
  }
}

// ─── VARIANT 2: Class Adapter (multiple inheritance via mixin) ────────────────

/**
 * Class Adapter — Why it's limited in TypeScript.
 *
 * In GoF's original C++ description, a Class Adapter uses *multiple inheritance*:
 *
 *   class Adapter : public Target, private Adaptee {
 *     TargetMethod() override { AdapteeMethod(); }
 *   }
 *
 * TypeScript (and JavaScript) has no true multiple class inheritance.
 * The closest approximation uses the "mixin" pattern:
 *   - The adapter class extends the Adaptee
 *   - The Target is declared as an interface (already satisfied by implements)
 *   - The mixin applies Target interface methods to the class prototype
 *
 * WHEN to prefer Class Adapter:
 *   - You need to override individual Adaptee methods (not just call them)
 *   - The adaptee is a class you can extend (not a function like fetch)
 *   - You need direct access to Adaptee's protected members
 *
 * WHEN to prefer Object Adapter (almost always in TypeScript):
 *   - The adaptee is a function, module, or external library instance
 *   - You need to adapt multiple adaptees (or adaptee subclasses) with one adapter
 *   - You want to inject mock adaptees in tests (constructor injection)
 *   - You want to avoid the inheritance chain becoming a maintenance burden
 */

/** Mixin helper — applies source class methods to target class prototype */
function applyMixins(derivedClass: { prototype: unknown }, baseClasses: Array<{ prototype: unknown }>): void {
  for (const baseClass of baseClasses) {
    Object.getOwnPropertyNames(baseClass.prototype).forEach((name) => {
      if (name !== 'constructor') {
        Object.defineProperty(
          (derivedClass as { prototype: Record<string, unknown> }).prototype,
          name,
          Object.getOwnPropertyDescriptor(baseClass.prototype, name) ?? Object.create(null),
        );
      }
    });
  }
}

/**
 * AxiosLegacyClassAdapter — Class Adapter.
 *
 * Extends AxiosLegacy (inherits Adaptee behavior) and implements HttpClient (Target).
 * Uses mixin to inherit from both — approximating C++ multiple inheritance.
 *
 * Note: This is mostly shown for educational purposes.
 * In real TypeScript projects, Object Adapter (AxiosLegacyAdapter above) is preferred.
 */
export class AxiosLegacyClassAdapter extends AxiosLegacy implements HttpClient {
  // AxiosLegacy's get/post/put/delete are inherited — but their signatures
  // don't match HttpClient. We must override each to translate the interface.

  // @ts-expect-error — Class Adapter intentionally overrides Adaptee methods to return HttpResponse
  // (Target) instead of AxiosResponse (Adaptee). This LSP tension is an inherent trade-off of the
  // Class Adapter pattern when Adaptee and Target have incompatible return types on the same names.
  override async get<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const response = await super.get<T>(url, toAxiosConfig(config));
    return toHttpResponse(response);
  }

  // @ts-expect-error — see comment above
  override async post<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const response = await super.post<T>(url, body, toAxiosConfig(config));
    return toHttpResponse(response);
  }

  // @ts-expect-error — see comment above
  override async put<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const response = await super.put<T>(url, body, toAxiosConfig(config));
    return toHttpResponse(response);
  }

  // @ts-expect-error — see comment above
  override async delete<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const response = await super.delete<T>(url, toAxiosConfig(config));
    return toHttpResponse(response);
  }
}

// Apply mixin — in a real Class Adapter with true multiple inheritance (e.g., in C++),
// this would be automatic. In TypeScript we must do this manually.
applyMixins(AxiosLegacyClassAdapter, [AxiosLegacy]);

// ─── Client ───────────────────────────────────────────────────────────────────

/**
 * ApiService — the Client.
 *
 * Depends ONLY on HttpClient. Never imports FetchAdapter, AxiosLegacyAdapter,
 * or AxiosLegacy directly. This is the "protected" code — it should never
 * change as you swap HTTP implementations.
 *
 * This demonstrates the migration scenario:
 *   Phase 1: inject AxiosLegacyAdapter — no code change in ApiService
 *   Phase 2: inject FetchAdapter — no code change in ApiService
 *   Both phases deliver the same results.
 */
export class ApiService {
  constructor(private readonly client: HttpClient) {}

  async getUser(id: string): Promise<{ id: string; name: string }> {
    const response = await this.client.get<{ id: string; name: string }>(`/users/${id}`, {
      timeout: 5000,
    });
    return response.data;
  }

  async createUser(name: string): Promise<{ id: string; name: string }> {
    const response = await this.client.post<{ id: string; name: string }>('/users', { name });
    return response.data;
  }

  async updateUser(id: string, name: string): Promise<{ id: string; name: string }> {
    const response = await this.client.put<{ id: string; name: string }>(`/users/${id}`, { name });
    return response.data;
  }

  async deleteUser(id: string): Promise<void> {
    await this.client.delete(`/users/${id}`);
  }
}

// ─── Utility functions ────────────────────────────────────────────────────────

/** Translate HttpClientConfig → AxiosConfig (used by Object and Class Adapters) */
function toAxiosConfig(config: HttpClientConfig): AxiosConfig {
  return {
    headers: config.headers,
    timeout: config.timeout,
    params: config.params,
  };
}

/** Translate AxiosResponse<T> → HttpResponse<T> (unwrap the Axios envelope) */
function toHttpResponse<T>(response: AxiosResponse<T>): HttpResponse<T> {
  return {
    data: response.data,
    status: response.status,
    headers: response.headers,
  };
}

/** Normalize AxiosError → HttpClientError */
function normalizeAxiosError(error: unknown): HttpClientError {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 0;
    return new HttpClientError(error.message, status, `AXIOS_${status || 'ERROR'}`);
  }
  return new HttpClientError(
    error instanceof Error ? error.message : 'Unknown error',
    0,
    'UNKNOWN_ERROR',
  );
}

/** Build a URL with query parameters serialized from an object */
function buildUrl(url: string, params?: Record<string, string | number | boolean>): string {
  if (!params || Object.keys(params).length === 0) return url;
  const query = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)])
  ).toString();
  return `${url}?${query}`;
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Adapter — in TypeScript, an Adapter can be expressed as a plain object
 * (satisfying the interface structurally) rather than a class.
 *
 * This is idiomatic for simple cases where there's no complex internal state.
 * The adapter is a factory function that closes over the adaptee.
 */
export function makeFetchClient(baseURL: string, fetchFn: typeof fetch = globalThis.fetch): HttpClient {
  async function request<T>(method: string, url: string, body?: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    const fullUrl = buildUrl(`${baseURL}${url}`, config.params);
    const controller = new AbortController();
    const timeoutId = config.timeout
      ? setTimeout(() => controller.abort(), config.timeout)
      : null;

    try {
      const response = await fetchFn(fullUrl, {
        method,
        headers: { 'Content-Type': 'application/json', ...config.headers },
        signal: controller.signal,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      if (timeoutId) clearTimeout(timeoutId);
      if (!response.ok) {
        throw new HttpClientError(`HTTP ${response.status}`, response.status, `HTTP_${response.status}`);
      }
      const data = response.status === 204 ? ({} as T) : await response.json() as T;
      return { data, status: response.status, headers: {} };
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      if (error instanceof HttpClientError) throw error;
      throw new HttpClientError(error instanceof Error ? error.message : 'Unknown error', 0, 'FETCH_ERROR');
    }
  }

  return {
    get: <T>(url: string, config?: HttpClientConfig) => request<T>('GET', url, undefined, config),
    post: <T>(url: string, body: unknown, config?: HttpClientConfig) => request<T>('POST', url, body, config),
    put: <T>(url: string, body: unknown, config?: HttpClientConfig) => request<T>('PUT', url, body, config),
    delete: <T>(url: string, config?: HttpClientConfig) => request<T>('DELETE', url, undefined, config),
  };
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Adapter Pattern Demo — HTTP Client Migration');
  console.log('═══════════════════════════════════════════════════════');

  // ── Object Adapter 1: AxiosLegacyAdapter ─────────────────────────────────
  console.log('\n── Phase 1: Using AxiosLegacyAdapter (existing library) ──');
  const axiosInstance = new AxiosLegacy('https://api.example.com');
  const legacyAdapter = new AxiosLegacyAdapter(axiosInstance);
  const serviceWithLegacy = new ApiService(legacyAdapter);
  const user1 = await serviceWithLegacy.getUser('42');
  console.log(`[Phase 1] Got user:`, user1);

  // ── Object Adapter 2: FetchAdapter ───────────────────────────────────────
  console.log('\n── Phase 2: Swapping to FetchAdapter (zero ApiService changes) ──');

  // Mock fetch for demo purposes (no real network call)
  const mockFetch: typeof fetch = async (input, _init) => {
    const url = typeof input === 'string' ? input : input.toString();
    console.log(`[MockFetch] ${_init?.method ?? 'GET'} ${url}`);
    return new Response(JSON.stringify({ id: '42', name: 'Fetched User' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  const fetchAdapter = new FetchAdapter('https://api.example.com', mockFetch);
  // Same ApiService class — just a different adapter injected
  const serviceWithFetch = new ApiService(fetchAdapter);
  const user2 = await serviceWithFetch.getUser('42');
  console.log(`[Phase 2] Got user:`, user2);

  // ── Class Adapter ─────────────────────────────────────────────────────────
  console.log('\n── Class Adapter variant (extends AxiosLegacy) ──');
  const classAdapter = new AxiosLegacyClassAdapter('https://api.example.com');
  const serviceWithClassAdapter = new ApiService(classAdapter);
  const user3 = await serviceWithClassAdapter.getUser('42');
  console.log(`[Class Adapter] Got user:`, user3);

  // ── Functional Adapter ────────────────────────────────────────────────────
  console.log('\n── Functional Adapter variant ──');
  const functionalClient = makeFetchClient('https://api.example.com', mockFetch);
  const serviceWithFunctional = new ApiService(functionalClient);
  const user4 = await serviceWithFunctional.getUser('42');
  console.log(`[Functional] Got user:`, user4);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: ApiService.getUser() never changed.');
  console.log('  All 4 adapters produced the same result shape.');
  console.log('  Migration is just an adapter swap at the injection site.');
  console.log('═══════════════════════════════════════════════════════');
}

// Guard: only run the demo when this file is executed directly (not when imported by tests).
// Using import.meta.url vs process.argv[1] is the ESM equivalent of Python's if __name__ == '__main__'.
const isMain = process.argv[1]?.endsWith('adapter.ts') || process.argv[1]?.endsWith('adapter.js');
if (isMain) {
  demo().catch(console.error);
}
