/**
 * Builder Pattern — REST API Client Example
 *
 * Run: npx tsx patterns/builder/examples/api-client/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Builder):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   function makeRequest(
 *     url: string,
 *     method?: HttpMethod,
 *     headers?: Record<string, string>,
 *     params?: Record<string, string>,
 *     body?: unknown,
 *     auth?: AuthConfig,
 *     timeoutMs?: number,
 *   ): HttpRequest { ... }
 *
 *   // At the call site — which argument is which?
 *   makeRequest('https://api.example.com/users', 'POST', undefined, undefined, payload, auth, 15_000);
 *
 * Problems:
 *   1. Telescoping constructor — optional parameters force `undefined` placeholders
 *   2. Argument order is arbitrary — easy to swap body and params accidentally
 *   3. No way to encode "authenticated POST" defaults without duplicating all args
 *   4. Adding an 8th parameter (e.g., retryPolicy) requires updating every caller
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Builder pattern):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   new HttpRequestBuilder()
 *     .withUrl('https://api.example.com/users')
 *     .withMethod('POST')
 *     .withAuth({ type: 'bearer', token: TOKEN })
 *     .withBody(payload)
 *     .withTimeout(15_000)
 *     .build();
 *
 * Benefits:
 *   - Each step is self-documenting — no positional argument guessing
 *   - Steps can be omitted entirely when defaults are acceptable
 *   - The Director (ApiService) encodes reusable sequences for authenticated
 *     and public requests without repeating the chain at every call site
 *   - The Product (HttpRequest) is validated and frozen on build()
 */

import { HttpRequestBuilder, createFunctionalRequest } from './builders/index.js';
import { ApiService } from './services/index.js';
import { printRequest } from './utils/index.js';
import type {
  CreateOrderPayload,
  CreateUserPayload,
  MetricsEventPayload,
} from './types/index.js';

const API_BASE = 'https://api.myapp.com';
const SESSION_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo';

function main(): void {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Builder Pattern — REST API Client Example');
  console.log('═══════════════════════════════════════════════════════════════');

  // ─── Scenario 1: Direct builder — paginated GET ─────────────────────────────

  console.log('\n▶ Scenario 1: Direct Builder — Fetching a paginated user list (GET)');

  const getUsersRequest = new HttpRequestBuilder()
    .withUrl(`${API_BASE}/users`)
    .withHeaders({ 'Accept': 'application/json', 'X-App-Version': '2.1.0' })
    .withAuth({ type: 'bearer', token: SESSION_TOKEN })
    .withParams({ page: '1', limit: '25', sort: 'createdAt:desc' })
    .withTimeout(10_000)
    .build();

  printRequest('GET /users', getUsersRequest);

  // ─── Scenario 2: Direct builder — POST with body ────────────────────────────

  console.log('\n▶ Scenario 2: Direct Builder — Creating a new order (POST with body)');

  const orderPayload: CreateOrderPayload = {
    customerId: 'cust-42',
    items: [
      { sku: 'WIDGET-001', qty: 2, unitPriceCents: 4999 },
      { sku: 'GADGET-007', qty: 1, unitPriceCents: 14999 },
    ],
    shippingAddress: { street: '123 Main St', city: 'Taipei', country: 'TW' },
  };

  const createOrderRequest = new HttpRequestBuilder()
    .withUrl(`${API_BASE}/orders`)
    .withMethod('POST')
    .withAuth({ type: 'bearer', token: SESSION_TOKEN })
    .withBody(orderPayload)
    .withTimeout(15_000)
    .build();

  printRequest('POST /orders', createOrderRequest);
  console.log('  (Note: Content-Type was auto-set by withBody())');

  // ─── Scenario 3: Direct builder — internal service via API key ──────────────

  console.log('\n▶ Scenario 3: Direct Builder — Internal metrics call via API Key');

  const metricsPayload: MetricsEventPayload = {
    event: 'order.created',
    orderId: 'order-9001',
    ts: Date.now(),
  };

  const metricsRequest = new HttpRequestBuilder()
    .withUrl('https://metrics.internal.myapp.com/v1/events')
    .withMethod('POST')
    .withAuth({ type: 'api-key', header: 'X-Internal-Key', key: 'int-key-srv-2024' })
    .withBody(metricsPayload)
    .withTimeout(3_000)
    .build();

  printRequest('POST /metrics (api-key)', metricsRequest);

  // ─── Scenario 4: Director — standard authenticated requests ─────────────────

  console.log('\n▶ Scenario 4: Director (ApiService) — Standard authenticated requests');
  console.log('  The Director applies auth, Accept, X-Client-Version, X-Request-Id');
  console.log('  to every request so callers only specify path and method.\n');

  const apiService = new ApiService(API_BASE, SESSION_TOKEN);

  const authenticatedGet = apiService.buildAuthenticatedRequest('/orders');
  printRequest('Director: GET /orders', authenticatedGet);

  const authenticatedDelete = apiService.buildAuthenticatedRequest('/orders/order-9001', 'DELETE');
  printRequest('Director: DELETE /orders/order-9001', authenticatedDelete);

  // ─── Scenario 5: Director — public health-check ─────────────────────────────

  console.log('\n▶ Scenario 5: Director — Public health-check (no auth, short timeout)');

  const healthCheck = apiService.buildPublicRequest('/health');
  printRequest('Director: GET /health', healthCheck);

  // ─── Scenario 6: Director — POST via Director ───────────────────────────────

  console.log('\n▶ Scenario 6: Director — POST via Director (body + auth in one call)');

  const newUser: CreateUserPayload = { name: 'Bob', email: 'bob@example.com', role: 'viewer' };
  const directorPost = apiService.buildPostRequest('/users', newUser);
  printRequest('Director: POST /users', directorPost);

  // ─── Scenario 7: Functional builder — immutable branching ───────────────────

  console.log('\n▶ Scenario 7: Functional Builder — branching from a shared base');
  console.log('  Each step returns a NEW builder (immutable), so we can safely');
  console.log('  branch from the same base to produce different Products.\n');

  const searchBase = createFunctionalRequest()
    .withUrl(`${API_BASE}/products/search`)
    .withHeaders({ 'Accept': 'application/json', 'X-App-Version': '2.1.0' })
    .withParams({ q: 'ergonomic keyboard', category: 'peripherals' })
    .withTimeout(8_000);

  const searchPage1 = searchBase.withParams({ page: '1', sortBy: 'relevance' }).build();
  const searchPage2 = searchBase.withParams({ page: '2', sortBy: 'relevance' }).build();
  const searchByPrice = searchBase.withParams({ page: '1', sortBy: 'price:asc' }).build();

  console.log(`  Page 1 params:    ${JSON.stringify(searchPage1.params)}`);
  console.log(`  Page 2 params:    ${JSON.stringify(searchPage2.params)}`);
  console.log(`  By price params:  ${JSON.stringify(searchByPrice.params)}`);
  console.log(
    `  All share url:    ${searchPage1.url === searchPage2.url && searchPage2.url === searchByPrice.url}`,
  );

  // ─── Scenario 8: Validation — build() throws clearly ───────────────────────

  console.log('\n▶ Scenario 8: Validation — build() throws a clear error when url is missing');

  try {
    new HttpRequestBuilder()
      .withMethod('POST')
      .withBody({ data: 'orphaned' })
      .build(); // no withUrl() — should throw
  } catch (err) {
    console.log(`  Caught: ${(err as Error).message}`);
  }

  try {
    new HttpRequestBuilder().withUrl(`${API_BASE}/test`).withTimeout(-1).build();
  } catch (err) {
    console.log(`  Caught: ${(err as Error).message}`);
  }

  try {
    createFunctionalRequest().withMethod('POST').build(); // no url — should throw
  } catch (err) {
    console.log(`  Caught: ${(err as Error).message}`);
  }

  // ─── Summary ────────────────────────────────────────────────────────────────

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  Builder pattern summary:');
  console.log('  - Direct builder:      self-documenting fluent chain per request');
  console.log('  - Director:            encodes reusable sequences (auth, public, post)');
  console.log('  - Functional builder:  immutable chain — safe to branch from a base');
  console.log('  - All variants produce an identical, frozen HttpRequest Product');
  console.log('═══════════════════════════════════════════════════════════════');
}

main();
