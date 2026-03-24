import { describe, it, expect } from 'vitest';
import {
  HttpRequestBuilder,
  ApiClient,
  createRequest,
  type HttpRequest,
  type RequestBuilder,
  type AuthConfig,
} from './builder.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const BASE_URL = 'https://api.example.com';
const TOKEN = 'tok-test-abc123';

// ─── Test 1: Core Behavior — Builder Constructs the Correct Product ───────────

describe('Builder: core behavior — step-by-step construction produces correct Product', () => {
  it('builds a minimal GET request with only url set', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/users`)
      .build();

    expect(req.url).toBe(`${BASE_URL}/users`);
    expect(req.method).toBe('GET');         // default
    expect(req.timeoutMs).toBe(30_000);     // default
    expect(req.auth).toBeUndefined();
    expect(req.body).toBeUndefined();
    expect(req.headers).toEqual({});
    expect(req.params).toEqual({});
  });

  it('builds a POST request with body and auto-sets Content-Type header', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/users`)
      .withMethod('POST')
      .withBody({ name: 'Alice', email: 'alice@example.com' })
      .build();

    expect(req.method).toBe('POST');
    expect(req.body).toEqual({ name: 'Alice', email: 'alice@example.com' });
    expect(req.headers['Content-Type']).toBe('application/json');
  });

  it('merges multiple withHeaders() calls (later calls extend, not replace)', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/data`)
      .withHeaders({ 'Accept': 'application/json' })
      .withHeaders({ 'X-Request-Id': 'req-001' })
      .build();

    expect(req.headers['Accept']).toBe('application/json');
    expect(req.headers['X-Request-Id']).toBe('req-001');
  });

  it('merges query params across multiple withParams() calls', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/search`)
      .withParams({ q: 'builder' })
      .withParams({ page: '1', limit: '10' })
      .build();

    expect(req.params).toEqual({ q: 'builder', page: '1', limit: '10' });
  });

  it('respects custom timeout set via withTimeout()', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/slow-endpoint`)
      .withTimeout(60_000)
      .build();

    expect(req.timeoutMs).toBe(60_000);
  });

  it('throws when build() is called without a URL', () => {
    expect(() =>
      new HttpRequestBuilder().withMethod('POST').build()
    ).toThrow('url is required');
  });

  it('throws when withTimeout() receives a non-positive value', () => {
    expect(() =>
      new HttpRequestBuilder().withUrl(`${BASE_URL}/x`).withTimeout(0).build()
    ).toThrow('Timeout must be a positive');
  });
});

// ─── Test 2: Auth Variants — Each AuthConfig Injects the Correct Header ──────

describe('Builder: auth variants — withAuth() injects headers correctly', () => {
  it('bearer auth adds Authorization: Bearer <token> header', () => {
    const auth: AuthConfig = { type: 'bearer', token: TOKEN };
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/protected`)
      .withAuth(auth)
      .build();

    expect(req.auth).toEqual(auth);
    expect(req.headers['Authorization']).toBe(`Bearer ${TOKEN}`);
  });

  it('basic auth adds Authorization: Basic <base64> header', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/admin`)
      .withAuth({ type: 'basic', username: 'admin', password: 's3cr3t' })
      .build();

    const expected = 'Basic ' + Buffer.from('admin:s3cr3t').toString('base64');
    expect(req.headers['Authorization']).toBe(expected);
  });

  it('api-key auth adds the specified header with the key value', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/metrics`)
      .withAuth({ type: 'api-key', header: 'X-Api-Key', key: 'key-internal-001' })
      .build();

    expect(req.headers['X-Api-Key']).toBe('key-internal-001');
    // Should NOT have Authorization header for api-key auth
    expect(req.headers['Authorization']).toBeUndefined();
  });

  it('explicit Content-Type set before withBody() is not overwritten by auto-detect', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/upload`)
      .withMethod('POST')
      .withHeaders({ 'Content-Type': 'text/plain' })
      .withBody('raw text payload')
      .build();

    // The explicitly set Content-Type should win
    expect(req.headers['Content-Type']).toBe('text/plain');
  });

  it('product is frozen — mutating headers after build() has no effect', () => {
    const req = new HttpRequestBuilder()
      .withUrl(`${BASE_URL}/users`)
      .withHeaders({ 'Accept': 'application/json' })
      .build();

    const mutableHeaders = req.headers as Record<string, string>;
    expect(() => { mutableHeaders['X-Injected'] = 'evil'; }).toThrow();
    expect(req.headers['X-Injected']).toBeUndefined();
  });
});

// ─── Test 3: Director — ApiClient Encodes Predefined Build Sequences ──────────

describe('Builder: Director — ApiClient builds correct presets without client boilerplate', () => {
  const client = new ApiClient('https://api.myapp.com', 'tok-director-xyz', 10_000);

  it('buildAuthenticatedRequest() produces a bearer-auth GET with standard headers', () => {
    const req = client.buildAuthenticatedRequest('/users');

    expect(req.url).toBe('https://api.myapp.com/users');
    expect(req.method).toBe('GET');
    expect(req.auth).toEqual({ type: 'bearer', token: 'tok-director-xyz' });
    expect(req.headers['Authorization']).toMatch(/^Bearer /);
    expect(req.headers['Accept']).toBe('application/json');
    expect(req.headers['X-Client-Version']).toBe('1.0.0');
    expect(req.timeoutMs).toBe(10_000);
  });

  it('buildAuthenticatedRequest() accepts an explicit method override', () => {
    const req = client.buildAuthenticatedRequest('/orders', 'DELETE');
    expect(req.method).toBe('DELETE');
    expect(req.auth).toBeDefined();
  });

  it('buildPublicRequest() produces an unauthenticated request with shorter timeout', () => {
    const req = client.buildPublicRequest('/status');

    expect(req.url).toBe('https://api.myapp.com/status');
    expect(req.method).toBe('GET');
    expect(req.auth).toBeUndefined();
    expect(req.headers['Authorization']).toBeUndefined();
    expect(req.timeoutMs).toBe(5_000); // shorter than authenticated requests
  });

  it('buildPostRequest() includes body, auth, and Content-Type', () => {
    const payload = { item: 'Widget', qty: 3 };
    const req = client.buildPostRequest('/orders', payload);

    expect(req.method).toBe('POST');
    expect(req.body).toEqual(payload);
    expect(req.headers['Content-Type']).toBe('application/json');
    expect(req.auth).toBeDefined();
  });

  it('Director-built requests are type-compatible with the RequestBuilder interface', () => {
    // Verify that HttpRequestBuilder satisfies the RequestBuilder interface structurally
    const builder: RequestBuilder = new HttpRequestBuilder();
    const req: HttpRequest = builder
      .withUrl(`${BASE_URL}/test`)
      .withMethod('PATCH')
      .build();

    expect(req.method).toBe('PATCH');
  });
});

// ─── Test 4: Functional Variant — createRequest() immutable builder chain ─────

describe('Builder: functional variant — createRequest() produces immutable, branchable chains', () => {
  it('builds a minimal GET from createRequest()', () => {
    const req = createRequest()
      .withUrl(`${BASE_URL}/items`)
      .build();

    expect(req.url).toBe(`${BASE_URL}/items`);
    expect(req.method).toBe('GET');
    expect(req.timeoutMs).toBe(30_000);
  });

  it('builder states are independent — branching from a base produces separate Products', () => {
    const base = createRequest()
      .withUrl(`${BASE_URL}/search`)
      .withHeaders({ 'Accept': 'application/json' })
      .withParams({ q: 'builder pattern' });

    const page1 = base.withParams({ page: '1' }).build();
    const page2 = base.withParams({ page: '2' }).build();

    // Both share the base URL and query term
    expect(page1.url).toBe(page2.url);
    expect(page1.params['q']).toBe('builder pattern');
    expect(page2.params['q']).toBe('builder pattern');

    // But they have different page numbers
    expect(page1.params['page']).toBe('1');
    expect(page2.params['page']).toBe('2');
  });

  it('withBody() auto-sets Content-Type in the functional variant', () => {
    const req = createRequest()
      .withUrl(`${BASE_URL}/events`)
      .withMethod('POST')
      .withBody({ type: 'click' })
      .build();

    expect(req.headers['Content-Type']).toBe('application/json');
    expect(req.body).toEqual({ type: 'click' });
  });

  it('explicitly set Content-Type before withBody() wins in functional variant', () => {
    const req = createRequest()
      .withUrl(`${BASE_URL}/raw`)
      .withMethod('POST')
      .withHeaders({ 'Content-Type': 'text/plain' })
      .withBody('hello')
      .build();

    expect(req.headers['Content-Type']).toBe('text/plain');
  });

  it('throws when build() called without url in functional variant', () => {
    expect(() =>
      createRequest().withMethod('POST').build()
    ).toThrow('url is required');
  });
});
