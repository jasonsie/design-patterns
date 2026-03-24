/**
 * axios-native.client.ts
 *
 * The ORIGINAL Axios client — the Adaptee.
 *
 * This represents the existing code that was written before HttpClient existed.
 * It has its own interface (AxiosConfig, AxiosResponse) that is incompatible
 * with the new HttpClient Target interface.
 *
 * We DO NOT modify this file during migration. The Adapter pattern lets us
 * keep this class exactly as-is and write a wrapper (AxiosLegacyAdapter) that
 * makes it look like HttpClient to the outside world.
 *
 * In a real codebase this would import the actual `axios` package.
 * Here we simulate its behavior faithfully without the real dependency.
 */

import type { AxiosConfig, AxiosResponse } from '../types/index.js';

/**
 * AxiosNativeClient — the Adaptee (what we're wrapping).
 *
 * This class uses Axios-specific API conventions:
 *   - Config uses AxiosConfig (not HttpClientConfig)
 *   - Responses are AxiosResponse<T> with a .data envelope and .statusText
 *   - Error type is AxiosError (not HttpClientError)
 *   - Interceptors, baseURL, transformRequest/transformResponse not represented
 *     here but exist in real Axios
 *
 * The ADAPTER's job is to bridge the gap between this interface and HttpClient.
 */
export class AxiosNativeClient {
  private readonly interceptors: Array<(config: AxiosConfig) => AxiosConfig> = [];

  constructor(private readonly baseURL: string = '') {}

  /**
   * Add a request interceptor — Axios-specific feature.
   * HttpClient has no concept of interceptors; adapters handle this via composition.
   */
  addRequestInterceptor(interceptor: (config: AxiosConfig) => AxiosConfig): void {
    this.interceptors.push(interceptor);
  }

  private applyInterceptors(config: AxiosConfig): AxiosConfig {
    return this.interceptors.reduce((cfg, interceptor) => interceptor(cfg), config);
  }

  /**
   * GET request — Axios convention:
   *   axios.get(url, config) → AxiosResponse<T>
   *
   * Different from HttpClient.get() in that:
   *   - Returns AxiosResponse (has .data wrapper, .statusText)
   *   - Throws AxiosError on non-2xx (not HttpClientError)
   *   - params is in config, not encoded in the URL
   */
  async get<T>(url: string, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    const resolvedConfig = this.applyInterceptors(config);
    const fullUrl = this.buildUrl(`${this.baseURL}${url}`, resolvedConfig.params);

    console.log(`  [AxiosNativeClient] GET ${fullUrl}`, {
      timeout: resolvedConfig.timeout,
      headers: resolvedConfig.headers,
    });

    // Simulate Axios behavior: successful response wrapped in AxiosResponse
    return this.simulateResponse<T>('GET', fullUrl, undefined);
  }

  /**
   * POST request — Axios convention:
   *   axios.post(url, data, config) → AxiosResponse<T>
   *
   * Note: parameter is called `data`, not `body` (different from HttpClient)
   */
  async post<T>(url: string, data: unknown, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    const resolvedConfig = this.applyInterceptors(config);
    const fullUrl = `${this.baseURL}${url}`;

    console.log(`  [AxiosNativeClient] POST ${fullUrl}`, { data, config: resolvedConfig });

    return this.simulateResponse<T>('POST', fullUrl, data);
  }

  /** PUT request — same Axios convention as POST */
  async put<T>(url: string, data: unknown, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    const resolvedConfig = this.applyInterceptors(config);
    const fullUrl = `${this.baseURL}${url}`;

    console.log(`  [AxiosNativeClient] PUT ${fullUrl}`, { data, config: resolvedConfig });

    return this.simulateResponse<T>('PUT', fullUrl, data);
  }

  /**
   * DELETE request — Axios convention:
   *   axios.delete(url, config) → AxiosResponse<T>
   *
   * Note: no `data` parameter in standard Axios DELETE (different from PUT/POST)
   */
  async delete<T>(url: string, config: AxiosConfig = {}): Promise<AxiosResponse<T>> {
    const resolvedConfig = this.applyInterceptors(config);
    const fullUrl = `${this.baseURL}${url}`;

    console.log(`  [AxiosNativeClient] DELETE ${fullUrl}`, { config: resolvedConfig });

    return this.simulateResponse<T>('DELETE', fullUrl, undefined);
  }

  /** Build URL with params serialized (Axios does this internally) */
  private buildUrl(url: string, params?: Record<string, string | number | boolean>): string {
    if (!params || Object.keys(params).length === 0) return url;
    const query = new URLSearchParams(
      Object.entries(params).map(([k, v]) => [k, String(v)])
    ).toString();
    return `${url}?${query}`;
  }

  /**
   * Simulate Axios's response envelope.
   * In production this would be the actual axios response object.
   */
  private simulateResponse<T>(method: string, url: string, data: unknown): AxiosResponse<T> {
    const urlObj = url.includes('?') ? url.split('?')[0] : url;
    const segments = (urlObj ?? url).split('/').filter(Boolean);
    const lastSegment = segments[segments.length - 1];
    const id = lastSegment && !isNaN(Number(lastSegment)) ? lastSegment : '1';

    // Simulate different responses based on method
    let responseData: unknown;
    let status: number;

    switch (method) {
      case 'GET':
        responseData = { id, name: `User ${id}`, email: `user${id}@example.com`, role: 'member' };
        status = 200;
        break;
      case 'POST':
        responseData = { ...(data as Record<string, unknown>), id: String(Date.now()) };
        status = 201;
        break;
      case 'PUT':
        responseData = { ...(data as Record<string, unknown>), id };
        status = 200;
        break;
      case 'DELETE':
        responseData = {};
        status = 204;
        break;
      default:
        responseData = {};
        status = 200;
    }

    // AxiosResponse shape — note: has statusText (HttpResponse does not)
    return {
      data: responseData as T,
      status,
      statusText: status === 200 ? 'OK' : status === 201 ? 'Created' : 'No Content',
      headers: {
        'content-type': 'application/json',
        'x-request-id': `req-${Date.now()}`,
      },
    };
  }
}
