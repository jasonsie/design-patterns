import { describe, it, expect, vi } from 'vitest';
import {
  FetchAdapter,
  AxiosLegacyAdapter,
  AxiosLegacyClassAdapter,
  AxiosLegacy,
  ApiService,
  HttpClientError,
  makeFetchClient,
  type HttpClient,
  type HttpClientConfig,
  type HttpResponse,
} from './adapter.js';

// ─── Test helpers ─────────────────────────────────────────────────────────────

/** Create a mock fetch function that returns a JSON response */
function mockFetchSuccess<T>(data: T, status = 200): typeof fetch {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );
}

/** Create a mock fetch function that returns an error response */
function mockFetchError(status: number, statusText: string): typeof fetch {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ error: statusText }), { status, statusText }),
  );
}

// ─── Test 1: FetchAdapter — translates HttpClientConfig → RequestInit ─────────

describe('FetchAdapter: translates HttpClient interface to native fetch()', () => {
  it('GET: calls fetch with the correct URL and method', async () => {
    const mockFetch = mockFetchSuccess({ id: '1', name: 'Alice' });
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    const result = await adapter.get<{ id: string; name: string }>('/users/1');

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.com/users/1');
    expect(init.method).toBe('GET');
    expect(result.data).toEqual({ id: '1', name: 'Alice' });
    expect(result.status).toBe(200);
  });

  it('GET: serializes params into the query string', async () => {
    const mockFetch = mockFetchSuccess([]);
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    await adapter.get('/users', { params: { page: 2, limit: 10 } });

    const [url] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toContain('page=2');
    expect(url).toContain('limit=10');
  });

  it('POST: sends body as JSON', async () => {
    const mockFetch = mockFetchSuccess({ id: '2', name: 'Bob' }, 201);
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    const result = await adapter.post('/users', { name: 'Bob' });

    const [, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ name: 'Bob' }));
    expect(result.status).toBe(201);
  });

  it('PUT: sends body as JSON with PUT method', async () => {
    const mockFetch = mockFetchSuccess({ id: '1', name: 'Updated' });
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    await adapter.put('/users/1', { name: 'Updated' });

    const [, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(init.body).toBe(JSON.stringify({ name: 'Updated' }));
  });

  it('DELETE: sends DELETE method with no body', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(null, { status: 204 }),
    );
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    const result = await adapter.delete('/users/1');

    const [, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
    expect(result.status).toBe(204);
  });

  it('throws HttpClientError on non-2xx response', async () => {
    const mockFetch = mockFetchError(404, 'Not Found');
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    await expect(adapter.get('/users/999')).rejects.toThrow(HttpClientError);
    await expect(adapter.get('/users/999')).rejects.toMatchObject({
      status: 404,
      code: 'HTTP_404',
    });
  });

  it('throws HttpClientError with TIMEOUT code when AbortController fires', async () => {
    const adapter = new FetchAdapter('https://api.example.com');
    // A fetch that hangs — we simulate an abort
    const abortingFetch: typeof fetch = vi.fn().mockImplementation((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        (init?.signal as AbortSignal | undefined)?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      });
    });

    const shortTimeoutAdapter = new FetchAdapter('https://api.example.com', abortingFetch);
    await expect(
      shortTimeoutAdapter.get('/slow', { timeout: 1 }),
    ).rejects.toMatchObject({ code: 'TIMEOUT' });
  }, 3000);

  it('passes custom headers to the underlying fetch', async () => {
    const mockFetch = mockFetchSuccess({});
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    await adapter.get('/secure', { headers: { Authorization: 'Bearer token123' } });

    const [, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer token123');
  });
});

// ─── Test 2: AxiosLegacyAdapter — translates AxiosLegacy → HttpClient ─────────

describe('AxiosLegacyAdapter: wraps AxiosLegacy to conform to HttpClient', () => {
  it('GET: returns HttpResponse<T> with data unwrapped from AxiosResponse', async () => {
    const legacyInstance = new AxiosLegacy('https://api.example.com');
    const adapter = new AxiosLegacyAdapter(legacyInstance);

    const result = await adapter.get<{ id: string; name: string }>('/users/1');

    // The AxiosResponse.data envelope is stripped — HttpResponse.data is the payload
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('status');
    expect(result).toHaveProperty('headers');
    expect(result.status).toBe(200);
  });

  it('POST: translates body and returns normalized HttpResponse', async () => {
    const legacyInstance = new AxiosLegacy('https://api.example.com');
    const adapter = new AxiosLegacyAdapter(legacyInstance);

    const result = await adapter.post('/users', { name: 'Charlie' });

    expect(result.status).toBe(201);
    expect(result.data).toHaveProperty('name', 'Charlie');
  });

  it('delegates to the injected AxiosLegacy instance', async () => {
    const legacyInstance = new AxiosLegacy('https://api.example.com');
    const getSpy = vi.spyOn(legacyInstance, 'get');
    const adapter = new AxiosLegacyAdapter(legacyInstance);

    await adapter.get('/users/5', { timeout: 3000 });

    expect(getSpy).toHaveBeenCalledWith('/users/5', expect.objectContaining({ timeout: 3000 }));
  });

  it('passes through config.params to AxiosConfig.params', async () => {
    const legacyInstance = new AxiosLegacy('https://api.example.com');
    const getSpy = vi.spyOn(legacyInstance, 'get');
    const adapter = new AxiosLegacyAdapter(legacyInstance);

    await adapter.get('/users', { params: { role: 'admin' } });

    expect(getSpy).toHaveBeenCalledWith('/users', expect.objectContaining({
      params: { role: 'admin' },
    }));
  });
});

// ─── Test 3: AxiosLegacyClassAdapter — Class Adapter variant ──────────────────

describe('AxiosLegacyClassAdapter: Class Adapter (extends AxiosLegacy)', () => {
  it('implements HttpClient interface and returns normalized responses', async () => {
    const adapter = new AxiosLegacyClassAdapter('https://api.example.com');

    const result = await adapter.get<{ id: string; name: string }>('/users/1');

    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('status', 200);
    expect(result).toHaveProperty('headers');
  });

  it('is an instance of both AxiosLegacy (Adaptee) and satisfies HttpClient (Target)', () => {
    const adapter = new AxiosLegacyClassAdapter('https://api.example.com');

    // Class Adapter inherits from Adaptee
    expect(adapter).toBeInstanceOf(AxiosLegacy);

    // And satisfies the Target interface (structural check)
    expect(typeof adapter.get).toBe('function');
    expect(typeof adapter.post).toBe('function');
    expect(typeof adapter.put).toBe('function');
    expect(typeof adapter.delete).toBe('function');
  });

  it('can be used directly as an HttpClient in ApiService', async () => {
    const adapter = new AxiosLegacyClassAdapter('https://api.example.com');
    const service = new ApiService(adapter);

    const user = await service.getUser('42');

    expect(user).toHaveProperty('id');
    expect(user).toHaveProperty('name');
  });
});

// ─── Test 4: ApiService — the Client that never changes ───────────────────────

describe('ApiService: depends only on HttpClient interface — adapter is transparent', () => {
  it('getUser works identically regardless of which adapter is injected', async () => {
    // Phase 1: AxiosLegacyAdapter
    const legacyAdapter = new AxiosLegacyAdapter(new AxiosLegacy('https://api.example.com'));
    const servicePhase1 = new ApiService(legacyAdapter);
    const user1 = await servicePhase1.getUser('1');
    expect(user1).toHaveProperty('id');
    expect(user1).toHaveProperty('name');

    // Phase 2: FetchAdapter
    const fetchAdapter = new FetchAdapter('https://api.example.com', mockFetchSuccess({ id: '1', name: 'Alice' }));
    const servicePhase2 = new ApiService(fetchAdapter);
    const user2 = await servicePhase2.getUser('1');
    expect(user2).toHaveProperty('id');
    expect(user2).toHaveProperty('name');

    // Same data structure — ApiService never changed
    expect(Object.keys(user1)).toEqual(Object.keys(user2));
  });

  it('createUser calls post on the adapter', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockPost = vi.fn() as any;
    mockPost.mockResolvedValue({ data: { id: '99', name: 'New User' }, status: 201, headers: {} });

    const mockClient: HttpClient = {
      get: vi.fn(),
      post: mockPost,
      put: vi.fn(),
      delete: vi.fn(),
    };

    const service = new ApiService(mockClient);
    const user = await service.createUser('New User');

    expect(mockPost).toHaveBeenCalledWith('/users', { name: 'New User' });
    expect(user.name).toBe('New User');
  });

  it('ApiService is completely decoupled — mock HttpClient works without any real adapter', async () => {
    /**
     * This is the most important test: ApiService works with ANY object that satisfies
     * the HttpClient interface. No import of FetchAdapter or AxiosLegacyAdapter needed.
     * This proves the Adapter pattern achieved its goal.
     */
    const mockClient: HttpClient = {
      get: vi.fn().mockResolvedValue({ data: { id: '7', name: 'Mock User' }, status: 200, headers: {} }),
      post: vi.fn().mockResolvedValue({ data: { id: '8', name: 'Created' }, status: 201, headers: {} }),
      put: vi.fn().mockResolvedValue({ data: { id: '7', name: 'Updated' }, status: 200, headers: {} }),
      delete: vi.fn().mockResolvedValue({ data: {}, status: 204, headers: {} }),
    };

    const service = new ApiService(mockClient);

    const user = await service.getUser('7');
    expect(user.id).toBe('7');

    const created = await service.createUser('Created');
    expect(created.name).toBe('Created');

    await service.updateUser('7', 'Updated');
    await service.deleteUser('7');

    expect(mockClient.get).toHaveBeenCalledTimes(1);
    expect(mockClient.post).toHaveBeenCalledTimes(1);
    expect(mockClient.put).toHaveBeenCalledTimes(1);
    expect(mockClient.delete).toHaveBeenCalledTimes(1);
  });
});

// ─── Test 5: Extensibility — add a new HttpClient adapter ─────────────────────

describe('Extensibility: new adapters integrate without modifying ApiService', () => {
  /**
   * SuperagentAdapter is a NEW adapter for a completely different HTTP library.
   * It did not exist when ApiService was written.
   * We verify it integrates seamlessly — demonstrating the Open/Closed Principle.
   */
  class SuperagentAdapter implements HttpClient {
    private readonly responses = new Map<string, unknown>([
      ['/users/99', { id: '99', name: 'Superagent User' }],
    ]);

    async get<T>(url: string, _config?: HttpClientConfig): Promise<HttpResponse<T>> {
      // Simulates superagent.get(url).set(headers)...
      const data = (this.responses.get(url) ?? { id: '0', name: 'Default' }) as T;
      return { data, status: 200, headers: {} };
    }

    async post<T>(url: string, body: unknown, _config?: HttpClientConfig): Promise<HttpResponse<T>> {
      return { data: body as T, status: 201, headers: {} };
    }

    async put<T>(url: string, body: unknown, _config?: HttpClientConfig): Promise<HttpResponse<T>> {
      return { data: body as T, status: 200, headers: {} };
    }

    async delete<T>(url: string, _config?: HttpClientConfig): Promise<HttpResponse<T>> {
      return { data: {} as T, status: 204, headers: {} };
    }
  }

  it('new SuperagentAdapter works in ApiService without any ApiService changes', async () => {
    const adapter = new SuperagentAdapter();
    const service = new ApiService(adapter);

    const user = await service.getUser('99');
    // The URL /users/99 matches our adapter's mock data
    expect(user).toHaveProperty('id');
    expect(user).toHaveProperty('name');
  });

  it('functional adapter factory also satisfies HttpClient interface', async () => {
    const mockFetch = mockFetchSuccess({ id: '3', name: 'Functional User' });
    const client = makeFetchClient('https://api.example.com', mockFetch);
    const service = new ApiService(client);

    const user = await service.getUser('3');
    expect(user.name).toBe('Functional User');
  });
});

// ─── Test 6: HttpClientError normalization ────────────────────────────────────

describe('HttpClientError: adapters normalize errors to a common shape', () => {
  it('FetchAdapter throws HttpClientError (not TypeError or native fetch error)', async () => {
    const mockFetch = mockFetchError(500, 'Internal Server Error');
    const adapter = new FetchAdapter('https://api.example.com', mockFetch);

    const error = await adapter.get('/broken').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpClientError);
    expect((error as HttpClientError).status).toBe(500);
    expect((error as HttpClientError).code).toBe('HTTP_500');
    expect((error as HttpClientError).name).toBe('HttpClientError');
  });

  it('HttpClientError carries status and code for programmatic handling', () => {
    const error = new HttpClientError('Not found', 404, 'HTTP_404');

    expect(error.message).toBe('Not found');
    expect(error.status).toBe(404);
    expect(error.code).toBe('HTTP_404');
    expect(error instanceof Error).toBe(true);
  });
});
