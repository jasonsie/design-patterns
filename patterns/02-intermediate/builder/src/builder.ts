/**
 * Builder Pattern — REST API Request Builder
 *
 * Intent (GoF): Separate the construction of a complex object from its
 * representation so that the same construction process can create different
 * representations.
 *
 * Participants:
 *   - RequestBuilder    : the Builder interface
 *   - HttpRequestBuilder: ConcreteBuilder — accumulates config via fluent API
 *   - HttpRequest       : the Product — immutable, validated request object
 *   - ApiClient         : the Director — encodes predefined build sequences
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

/** HTTP methods supported by the builder */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Authentication credential shapes */
export type AuthConfig =
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'api-key'; header: string; key: string };

/**
 * HttpRequest — the Product.
 *
 * An immutable, fully-validated HTTP request configuration.
 * Produced exclusively by the Builder's `build()` method.
 * Clients never construct this directly — that is the Builder's whole point.
 */
export interface HttpRequest {
  readonly url: string;
  readonly method: HttpMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly params: Readonly<Record<string, string>>;
  readonly body: unknown | undefined;
  readonly auth: AuthConfig | undefined;
  readonly timeoutMs: number;
}

// ─── Builder interface ────────────────────────────────────────────────────────

/**
 * RequestBuilder — the Builder interface.
 *
 * Declares the step-by-step construction API.
 * Each method returns `this` (the builder itself) to enable method chaining.
 * The `build()` method is the terminal step that assembles and validates
 * the Product. ConcreteBuilders implement the accumulation differently
 * (e.g., one might encrypt the body, another might sign the headers).
 */
export interface RequestBuilder {
  /** Set the target URL (required) */
  withUrl(url: string): this;

  /** Override the HTTP method (default: GET) */
  withMethod(method: HttpMethod): this;

  /** Merge additional headers into the request */
  withHeaders(headers: Record<string, string>): this;

  /** Merge query string parameters */
  withParams(params: Record<string, string>): this;

  /** Set the request body (auto-sets Content-Type: application/json if not already set) */
  withBody(body: unknown): this;

  /** Attach an authentication credential */
  withAuth(auth: AuthConfig): this;

  /** Set request timeout in milliseconds (default: 30 000) */
  withTimeout(timeoutMs: number): this;

  /** Assemble and validate the Product; throws if required fields are missing */
  build(): HttpRequest;
}

// ─── ConcreteBuilder ─────────────────────────────────────────────────────────

/**
 * HttpRequestBuilder — ConcreteBuilder.
 *
 * Implements the RequestBuilder interface by accumulating partial state
 * in private mutable fields and assembling the immutable HttpRequest on `build()`.
 *
 * The fluent API (`return this`) allows call chains like:
 *   new HttpRequestBuilder()
 *     .withUrl('https://api.example.com/users')
 *     .withMethod('POST')
 *     .withAuth({ type: 'bearer', token: 'tok-abc' })
 *     .build();
 *
 * This eliminates the telescoping-constructor anti-pattern (a constructor
 * with 7 optional parameters where callers pass `undefined` for each unused one).
 */
export class HttpRequestBuilder implements RequestBuilder {
  private _url = '';
  private _method: HttpMethod = 'GET';
  private _headers: Record<string, string> = {};
  private _params: Record<string, string> = {};
  private _body: unknown = undefined;
  private _auth: AuthConfig | undefined = undefined;
  private _timeoutMs = 30_000;

  withUrl(url: string): this {
    this._url = url;
    return this;
  }

  withMethod(method: HttpMethod): this {
    this._method = method;
    return this;
  }

  withHeaders(headers: Record<string, string>): this {
    // Merge rather than replace so multiple withHeaders() calls accumulate
    this._headers = { ...this._headers, ...headers };
    return this;
  }

  withParams(params: Record<string, string>): this {
    this._params = { ...this._params, ...params };
    return this;
  }

  withBody(body: unknown): this {
    this._body = body;
    // Automatically add JSON content-type when a body is provided
    if (!this._headers['Content-Type']) {
      this._headers['Content-Type'] = 'application/json';
    }
    return this;
  }

  withAuth(auth: AuthConfig): this {
    this._auth = auth;
    // Inject the Authorization header so the Product is self-contained
    if (auth.type === 'bearer') {
      this._headers['Authorization'] = `Bearer ${auth.token}`;
    } else if (auth.type === 'basic') {
      const encoded = Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
      this._headers['Authorization'] = `Basic ${encoded}`;
    } else if (auth.type === 'api-key') {
      this._headers[auth.header] = auth.key;
    }
    return this;
  }

  withTimeout(timeoutMs: number): this {
    if (timeoutMs <= 0) throw new Error('Timeout must be a positive number of milliseconds');
    this._timeoutMs = timeoutMs;
    return this;
  }

  /**
   * Assemble the immutable HttpRequest.
   * Validates that the URL is non-empty before producing the Product.
   * Freezes nested objects so callers cannot mutate the result.
   */
  build(): HttpRequest {
    if (!this._url) {
      throw new Error('HttpRequestBuilder: url is required — call withUrl() before build()');
    }

    return Object.freeze({
      url: this._url,
      method: this._method,
      headers: Object.freeze({ ...this._headers }),
      params: Object.freeze({ ...this._params }),
      body: this._body,
      auth: this._auth,
      timeoutMs: this._timeoutMs,
    });
  }
}

// ─── Director ─────────────────────────────────────────────────────────────────

/**
 * ApiClient — the Director.
 *
 * The Director knows *how* to use the builder to construct commonly-needed
 * configurations. It encodes reusable build sequences so callers don't have
 * to repeat the same withHeaders / withAuth / withTimeout chains everywhere.
 *
 * The Director is optional in the pattern — clients can call the builder
 * directly. The Director adds value when the same multi-step sequence is
 * reused across many call sites.
 */
export class ApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly defaultToken: string,
    private readonly defaultTimeoutMs = 10_000,
  ) {}

  /**
   * Build a fully-authenticated JSON API request.
   * Applies bearer auth, common headers, and the standard timeout.
   */
  buildAuthenticatedRequest(path: string, method: HttpMethod = 'GET'): HttpRequest {
    return new HttpRequestBuilder()
      .withUrl(`${this.baseUrl}${path}`)
      .withMethod(method)
      .withHeaders({
        'Accept': 'application/json',
        'X-Client-Version': '1.0.0',
        'X-Request-Id': `req-${Date.now()}`,
      })
      .withAuth({ type: 'bearer', token: this.defaultToken })
      .withTimeout(this.defaultTimeoutMs)
      .build();
  }

  /**
   * Build an unauthenticated public request (e.g., health-check, public feed).
   * No auth header, shorter timeout.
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
   * Build an authenticated POST request with a JSON body.
   * Director composes withBody + withAuth so the caller supplies only data.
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

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Builder — createRequest()
 *
 * In TypeScript, the Builder pattern's step-accumulation can also be expressed
 * as a function returning a plain frozen object through a fluent chain of
 * pure transformers. The "builder" is a closure over an accumulator record.
 *
 * Key difference from the OOP variant:
 *   - No class, no `this` — just a factory function and a chain of methods.
 *   - Each step returns a new partial config (immutable accumulation).
 *   - Useful when you want to pass "builder configs" around as data.
 */
export interface RequestConfig {
  readonly url?: string;
  readonly method?: HttpMethod;
  readonly headers?: Record<string, string>;
  readonly params?: Record<string, string>;
  readonly body?: unknown;
  readonly timeoutMs?: number;
}

export interface FunctionalBuilder {
  withUrl(url: string): FunctionalBuilder;
  withMethod(method: HttpMethod): FunctionalBuilder;
  withHeaders(headers: Record<string, string>): FunctionalBuilder;
  withParams(params: Record<string, string>): FunctionalBuilder;
  withBody(body: unknown): FunctionalBuilder;
  withTimeout(ms: number): FunctionalBuilder;
  build(): HttpRequest;
}

/**
 * createRequest — factory function returning a FunctionalBuilder.
 *
 * Each method creates a new builder with the merged config, so intermediate
 * builder states are independent and reusable (unlike the mutable OOP builder).
 */
export function createRequest(initial: RequestConfig = {}): FunctionalBuilder {
  const config: RequestConfig = { ...initial };

  const builder: FunctionalBuilder = {
    withUrl: (url) => createRequest({ ...config, url }),
    withMethod: (method) => createRequest({ ...config, method }),
    withHeaders: (headers) => createRequest({ ...config, headers: { ...config.headers, ...headers } }),
    withParams: (params) => createRequest({ ...config, params: { ...config.params, ...params } }),
    withBody: (body) => createRequest({
      ...config,
      body,
      headers: { 'Content-Type': 'application/json', ...config.headers },
    }),
    withTimeout: (timeoutMs) => createRequest({ ...config, timeoutMs }),

    build(): HttpRequest {
      if (!config.url) {
        throw new Error('createRequest: url is required — call withUrl() before build()');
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

  return builder;
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Builder Pattern Demo — REST API Request Builder');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant — Direct builder usage ───────────────────────────────────

  console.log('\n── Direct Builder Usage ────────────────────────────────');

  // Simple authenticated GET
  const getRequest = new HttpRequestBuilder()
    .withUrl('https://api.example.com/users')
    .withHeaders({ 'Accept': 'application/json' })
    .withAuth({ type: 'bearer', token: 'tok-secret-123' })
    .withParams({ page: '1', limit: '20' })
    .build();

  console.log('[GET] Request built:', {
    url: getRequest.url,
    method: getRequest.method,
    params: getRequest.params,
    hasAuth: !!getRequest.auth,
  });

  // POST with body — builder auto-sets Content-Type
  const postRequest = new HttpRequestBuilder()
    .withUrl('https://api.example.com/users')
    .withMethod('POST')
    .withAuth({ type: 'bearer', token: 'tok-secret-123' })
    .withBody({ name: 'Alice', email: 'alice@example.com' })
    .withTimeout(15_000)
    .build();

  console.log('[POST] Request built:', {
    url: postRequest.url,
    method: postRequest.method,
    contentType: postRequest.headers['Content-Type'],
    body: postRequest.body,
    timeoutMs: postRequest.timeoutMs,
  });

  // API-key auth variant
  const internalRequest = new HttpRequestBuilder()
    .withUrl('https://internal.example.com/metrics')
    .withAuth({ type: 'api-key', header: 'X-Api-Key', key: 'key-internal-abc' })
    .withTimeout(3_000)
    .build();

  console.log('[API-KEY] Request built:', {
    url: internalRequest.url,
    apiKeyHeader: internalRequest.headers['X-Api-Key'] ? 'set' : 'missing',
  });

  // ── OOP Variant — Director usage ─────────────────────────────────────────

  console.log('\n── Director Usage ──────────────────────────────────────');

  const client = new ApiClient('https://api.myapp.com', 'tok-jwt-xyz');

  const authGet = client.buildAuthenticatedRequest('/orders', 'GET');
  console.log('[Director:GET] url:', authGet.url, '| auth:', authGet.auth?.type);

  const publicGet = client.buildPublicRequest('/status');
  console.log('[Director:Public] url:', publicGet.url, '| auth:', publicGet.auth ?? 'none', '| timeout:', publicGet.timeoutMs);

  const authPost = client.buildPostRequest('/orders', { item: 'Widget', qty: 3 });
  console.log('[Director:POST] url:', authPost.url, '| body:', authPost.body);

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant ──────────────────────────────────');

  // The key difference: builder states are immutable, so we can branch from a base
  const baseBuilder = createRequest()
    .withUrl('https://api.example.com/search')
    .withHeaders({ 'Accept': 'application/json' })
    .withTimeout(5_000);

  // Branch 1: paginated results
  const page1 = baseBuilder.withParams({ q: 'builder pattern', page: '1' }).build();
  // Branch 2: next page — baseBuilder is unchanged, so this is safe
  const page2 = baseBuilder.withParams({ q: 'builder pattern', page: '2' }).build();

  console.log('[Functional] page1 params:', page1.params);
  console.log('[Functional] page2 params:', page2.params);
  console.log('[Functional] Same base url?', page1.url === page2.url); // true

  // Error case: build() without url throws
  try {
    createRequest().withMethod('POST').build();
  } catch (e) {
    console.log('[Functional] Expected error:', (e as Error).message);
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: The same HttpRequestBuilder constructs');
  console.log('  GET, POST, authenticated, and public requests using');
  console.log('  the same step-by-step process. Clients never call new');
  console.log('  HttpRequest() directly — that is the Builder\'s job.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
