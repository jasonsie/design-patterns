/**
 * services/api.service.ts
 *
 * ApiService — the Client in the Adapter pattern.
 *
 * This service performs all HTTP operations via the HttpClient interface.
 * It has zero knowledge of FetchAdapter, AxiosLegacyAdapter, or any other
 * concrete implementation. The adapter is injected at construction time.
 *
 * This is the critical invariant the Adapter pattern enforces:
 *   - Swapping the underlying HTTP library = swap the adapter at the injection site
 *   - ApiService itself never changes — not a single line diff
 *
 * In a real codebase with 200+ call sites, this means the entire migration
 * from Axios → Fetch is a one-line change at each injection point, not
 * a rewrite of every service that makes HTTP calls.
 */

import type { HttpClient, HttpClientConfig, HttpResponse, User, Post } from '../types/index.js';

export class ApiService {
  constructor(
    /** Injected HTTP client — any adapter satisfying the HttpClient interface */
    private readonly http: HttpClient,
  ) {}

  // ─── User endpoints ───────────────────────────────────────────────────────

  /**
   * Fetch all users, optionally filtered by role.
   *
   * Uses HttpClient.get() — the adapter handles serializing `params` into the URL.
   */
  async getUsers(role?: User['role']): Promise<HttpResponse<User[]>> {
    const config: HttpClientConfig = role ? { params: { role } } : {};
    return this.http.get<User[]>('/users', config);
  }

  /**
   * Fetch a single user by ID.
   *
   * The adapter resolves the path against baseURL — ApiService only knows
   * about resource paths, never full URLs.
   */
  async getUser(id: string): Promise<HttpResponse<User>> {
    return this.http.get<User>(`/users/${id}`);
  }

  /**
   * Create a new user.
   *
   * Uses HttpClient.post() — the adapter translates the body to the correct
   * wire format (JSON.stringify for Fetch, or Axios's native data serialization).
   */
  async createUser(data: Omit<User, 'id'>): Promise<HttpResponse<User>> {
    return this.http.post<User>('/users', data, {
      headers: { 'X-Idempotency-Key': `create-${Date.now()}` },
    });
  }

  /**
   * Update an existing user (full replacement).
   */
  async updateUser(id: string, data: Omit<User, 'id'>): Promise<HttpResponse<User>> {
    return this.http.put<User>(`/users/${id}`, data);
  }

  /**
   * Delete a user. Returns an empty response (204 No Content).
   */
  async deleteUser(id: string): Promise<HttpResponse<Record<string, never>>> {
    return this.http.delete<Record<string, never>>(`/users/${id}`);
  }

  // ─── Post endpoints ───────────────────────────────────────────────────────

  /**
   * Fetch all posts by a specific author.
   */
  async getPostsByAuthor(authorId: string): Promise<HttpResponse<Post[]>> {
    return this.http.get<Post[]>('/posts', { params: { authorId } });
  }

  /**
   * Create a post on behalf of a user.
   */
  async createPost(data: Omit<Post, 'id'>): Promise<HttpResponse<Post>> {
    return this.http.post<Post>('/posts', data);
  }
}
