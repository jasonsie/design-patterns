// Problem: Migrating from Axios to native Fetch requires changing 200+ call sites — unless you introduce an Adapter

/**
 * index.ts — Entry point for the HTTP Client Migration example.
 *
 * This demo shows the Adapter pattern in action across a realistic migration
 * scenario: replacing Axios with native Fetch as the HTTP transport layer.
 *
 * Participants:
 *   Target:   HttpClient interface    (what ApiService speaks)
 *   Adaptee:  AxiosNativeClient       (old library, incompatible interface)
 *   Adapter:  AxiosLegacyAdapter      (wraps Axios → speaks HttpClient)
 *   Adapter:  FetchAdapter            (wraps native fetch → speaks HttpClient)
 *   Client:   ApiService              (only knows HttpClient — never changes)
 */

import { AxiosNativeClient } from './adapters/axios-native.client.js';
import { AxiosLegacyAdapter, FetchAdapter } from './adapters/index.js';
import { ApiService } from './services/index.js';
import type { User } from './types/index.js';

// ─── Mock fetch — avoids real network calls in the demo ──────────────────────

/**
 * mockFetch simulates a REST API server.
 *
 * FetchAdapter accepts a custom `fetchFn` in its constructor (dependency
 * injection). By passing mockFetch instead of globalThis.fetch we get
 * predictable, offline-friendly demo output while exercising the full
 * adapter translation path exactly as it runs in production.
 */
function mockFetch(url: string, init?: RequestInit): Promise<Response> {
  const method = init?.method ?? 'GET';
  const urlPath = url.split('?')[0] ?? url;
  const segments = urlPath.split('/').filter(Boolean);
  const lastSegment = segments[segments.length - 1];
  const id = lastSegment && !isNaN(Number(lastSegment)) ? lastSegment : '1';

  let body: unknown;
  let status: number;

  switch (method) {
    case 'GET':
      if (urlPath.endsWith('/users')) {
        body = [
          { id: '1', name: 'Alice', email: 'alice@example.com', role: 'admin' },
          { id: '2', name: 'Bob', email: 'bob@example.com', role: 'member' },
        ];
      } else {
        body = { id, name: `User ${id}`, email: `user${id}@example.com`, role: 'member' };
      }
      status = 200;
      break;
    case 'POST': {
      const requestData = init?.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : {};
      body = { ...requestData, id: String(Date.now()) };
      status = 201;
      break;
    }
    case 'PUT': {
      const requestData = init?.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : {};
      body = { ...requestData, id };
      status = 200;
      break;
    }
    case 'DELETE':
      body = null;
      status = 204;
      break;
    default:
      body = {};
      status = 200;
  }

  const responseBody = body !== null ? JSON.stringify(body) : '';

  const response = new Response(responseBody, {
    status,
    headers: {
      'content-type': 'application/json',
      'x-request-id': `mock-req-${Date.now()}`,
    },
  });

  return Promise.resolve(response);
}

// ─── Demo scenes ─────────────────────────────────────────────────────────────

function printHeading(text: string): void {
  const line = '─'.repeat(text.length + 4);
  console.log(`\n┌${line}┐`);
  console.log(`│  ${text}  │`);
  console.log(`└${line}┘`);
}

function printSection(label: string): void {
  console.log(`\n  ▸ ${label}`);
}

async function scene1_axiosAdapter(baseURL: string): Promise<void> {
  printHeading('Scene 1: ApiService powered by AxiosLegacyAdapter (old way)');

  console.log('\n  Setup:');
  console.log('    const axiosClient  = new AxiosNativeClient(baseURL)');
  console.log('    const adapter      = new AxiosLegacyAdapter(axiosClient)');
  console.log('    const apiService   = new ApiService(adapter)');
  console.log('\n  The AxiosLegacyAdapter wraps AxiosNativeClient and translates');
  console.log('  its response shape to match the HttpClient interface.\n');

  const axiosClient = new AxiosNativeClient(baseURL);

  // Demonstrate Axios-specific feature (interceptors) still works through adapter
  axiosClient.addRequestInterceptor((config) => ({
    ...config,
    headers: { ...config.headers, 'X-Client-Version': '1.0.0' },
  }));

  const adapter = new AxiosLegacyAdapter(axiosClient);
  const apiService = new ApiService(adapter);

  printSection('getUsers()');
  const usersResponse = await apiService.getUsers();
  console.log(`    → status: ${usersResponse.status}, data:`, usersResponse.data);

  printSection('getUser("42")');
  const userResponse = await apiService.getUser('42');
  console.log(`    → status: ${userResponse.status}, data:`, userResponse.data);

  printSection('createUser({ name, email, role })');
  const newUser: Omit<User, 'id'> = { name: 'Charlie', email: 'charlie@example.com', role: 'viewer' };
  const createResponse = await apiService.createUser(newUser);
  console.log(`    → status: ${createResponse.status}, data:`, createResponse.data);
}

async function scene2_fetchAdapter(baseURL: string): Promise<void> {
  printHeading('Scene 2: Same ApiService powered by FetchAdapter (new way)');

  console.log('\n  Setup:');
  console.log('    const adapter    = new FetchAdapter(baseURL, mockFetch)');
  console.log('    const apiService = new ApiService(adapter)');
  console.log('\n  FetchAdapter wraps native fetch() and translates its Response');
  console.log('  object to HttpResponse<T>. params → query string, timeout → AbortController.\n');

  const adapter = new FetchAdapter(baseURL, mockFetch);
  const apiService = new ApiService(adapter);

  printSection('getUsers()');
  const usersResponse = await apiService.getUsers();
  console.log(`    → status: ${usersResponse.status}, data:`, usersResponse.data);

  printSection('getUser("42")');
  const userResponse = await apiService.getUser('42');
  console.log(`    → status: ${userResponse.status}, data:`, userResponse.data);

  printSection('createUser({ name, email, role })');
  const newUser: Omit<User, 'id'> = { name: 'Charlie', email: 'charlie@example.com', role: 'viewer' };
  const createResponse = await apiService.createUser(newUser);
  console.log(`    → status: ${createResponse.status}, data:`, createResponse.data);
}

async function scene3_identicalServiceCode(): Promise<void> {
  printHeading('Scene 3: ApiService code is IDENTICAL regardless of adapter');

  console.log(`
  The ApiService implementation never changes between Scene 1 and Scene 2.
  It only speaks the HttpClient interface:

    class ApiService {
      constructor(private readonly http: HttpClient) {}

      async getUsers() {
        return this.http.get<User[]>('/users');  // ← same call, always
      }
    }

  The adapter is swapped at the injection point — ApiService has zero diffs.
  `);
}

async function scene4_migrationDemo(baseURL: string): Promise<void> {
  printHeading('Scene 4: The migration — swap adapter, touch nothing else');

  console.log('\n  BEFORE migration (Axios):');
  console.log('    ┌─────────────────────────────────────────────────────┐');
  console.log('    │ const service = new ApiService(                     │');
  console.log('    │   new AxiosLegacyAdapter(new AxiosNativeClient(url))│');
  console.log('    │ )                                                   │');
  console.log('    └─────────────────────────────────────────────────────┘');

  const beforeService = new ApiService(
    new AxiosLegacyAdapter(new AxiosNativeClient(baseURL)),
  );

  printSection('Before: getPostsByAuthor("user-99")');
  const beforePosts = await beforeService.getPostsByAuthor('user-99');
  console.log(`    → status: ${beforePosts.status}, data:`, beforePosts.data);

  console.log('\n  AFTER migration (Fetch) — one-line change at the injection site:');
  console.log('    ┌──────────────────────────────────────────────────┐');
  console.log('    │ const service = new ApiService(                  │');
  console.log('    │   new FetchAdapter(url, mockFetch)               │  ← only this line changes');
  console.log('    │ )                                                 │');
  console.log('    └──────────────────────────────────────────────────┘');

  const afterService = new ApiService(
    new FetchAdapter(baseURL, mockFetch),
  );

  printSection('After: getPostsByAuthor("user-99")');
  const afterPosts = await afterService.getPostsByAuthor('user-99');
  console.log(`    → status: ${afterPosts.status}, data:`, afterPosts.data);

  console.log(`
  Both calls produce identical HttpResponse<Post[]> shapes.
  ApiService.getPostsByAuthor() was not modified — not one character.
  The Adapter pattern absorbed the entire interface incompatibility.
  `);
}

// ─── Entry point ─────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const BASE_URL = 'https://api.example.com';

  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Adapter Pattern — HTTP Client Migration Demo            ║');
  console.log('╠══════════════════════════════════════════════════════════╣');
  console.log('║  Problem: Migrating from Axios to native Fetch requires  ║');
  console.log('║  changing 200+ call sites — unless you use an Adapter.  ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  await scene1_axiosAdapter(BASE_URL);
  await scene2_fetchAdapter(BASE_URL);
  await scene3_identicalServiceCode();
  await scene4_migrationDemo(BASE_URL);

  printHeading('Summary');
  console.log(`
  Pattern participants in this example:
    Target    → HttpClient interface          (the stable contract)
    Adaptee   → AxiosNativeClient             (incompatible old library)
    Adapters  → AxiosLegacyAdapter            (wraps Axios → HttpClient)
                FetchAdapter                  (wraps native fetch → HttpClient)
    Client    → ApiService                    (only ever sees HttpClient)

  Key insight:
    200+ call sites in a real codebase all depend on ApiService.
    ApiService depends only on HttpClient (an interface, not a class).
    The adapter is injected once, at the composition root.
    Migrating from Axios to Fetch = swapping one line in one place.
    Zero changes to services, controllers, or other consumers.
  `);
}

main().catch(console.error);
