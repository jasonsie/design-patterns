/**
 * axios-legacy.adapter.ts
 *
 * Concrete Adapter: wraps AxiosNativeClient (the Adaptee) to match the
 * HttpClient (Target) interface.
 *
 * This is the TRANSITION adapter in the migration scenario. It lets services
 * that haven't been updated yet continue to use AxiosNativeClient under the
 * hood, while their call sites only ever see the HttpClient interface.
 *
 * When a service is ready to migrate:
 *   - BEFORE: new ApiService(new AxiosLegacyAdapter(axiosInstance))
 *   - AFTER:  new ApiService(new FetchAdapter('https://api.example.com'))
 *   - ApiService itself never changes — zero diff in the service file.
 *
 * Interface translation performed:
 *   HttpClientConfig → AxiosConfig          (translate config shape)
 *   AxiosResponse<T> → HttpResponse<T>      (strip .statusText, unwrap .data)
 *   AxiosNativeClient errors → HttpClientError (normalize error shape)
 */

import { HttpClientError } from '../types/index.js';
import type { HttpClient, HttpClientConfig, HttpResponse } from '../types/index.js';
import type { AxiosNativeClient } from './axios-native.client.js';

/**
 * AxiosLegacyAdapter — Concrete Object Adapter.
 *
 * Composition: this.axiosClient is the Adaptee.
 *
 * This is the "HAS-A" relationship that defines Object Adapter:
 *   AxiosLegacyAdapter HAS-A AxiosNativeClient
 *
 * Contrast with Class Adapter (see src/adapter.ts) where:
 *   Adapter IS-A AxiosNativeClient (via inheritance/mixin)
 *
 * Why composition is better here:
 *   1. AxiosNativeClient can be any instance — including subclasses
 *      (e.g., AuthenticatedAxiosClient extends AxiosNativeClient)
 *   2. Easier to test — inject a mock AxiosNativeClient in tests
 *   3. No risk of accidentally calling an un-overridden Adaptee method
 *      (with inheritance, forgetting to override a method silently
 *       exposes the incompatible Adaptee interface)
 */
export class AxiosLegacyAdapter implements HttpClient {
  constructor(private readonly axiosClient: AxiosNativeClient) {}

  async get<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      console.log(`  [AxiosLegacyAdapter] translating GET ${url} → AxiosNativeClient`);
      const axiosResponse = await this.axiosClient.get<T>(url, toAxiosConfig(config));
      return toHttpResponse(axiosResponse);
    } catch (error) {
      throw normalizeError(error);
    }
  }

  async post<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      console.log(`  [AxiosLegacyAdapter] translating POST ${url} → AxiosNativeClient`);
      const axiosResponse = await this.axiosClient.post<T>(url, body, toAxiosConfig(config));
      return toHttpResponse(axiosResponse);
    } catch (error) {
      throw normalizeError(error);
    }
  }

  async put<T>(url: string, body: unknown, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      console.log(`  [AxiosLegacyAdapter] translating PUT ${url} → AxiosNativeClient`);
      const axiosResponse = await this.axiosClient.put<T>(url, body, toAxiosConfig(config));
      return toHttpResponse(axiosResponse);
    } catch (error) {
      throw normalizeError(error);
    }
  }

  async delete<T>(url: string, config: HttpClientConfig = {}): Promise<HttpResponse<T>> {
    try {
      console.log(`  [AxiosLegacyAdapter] translating DELETE ${url} → AxiosNativeClient`);
      const axiosResponse = await this.axiosClient.delete<T>(url, toAxiosConfig(config));
      return toHttpResponse(axiosResponse);
    } catch (error) {
      throw normalizeError(error);
    }
  }
}

// ─── Translation helpers (private to this adapter) ───────────────────────────

/**
 * Translate HttpClientConfig → AxiosConfig.
 *
 * The field names happen to be the same here, but the translation step is
 * important: it makes explicit that these are two different types with
 * two different owners. If AxiosConfig ever adds or renames a field,
 * only this function needs to change — not all the callers.
 */
function toAxiosConfig(config: HttpClientConfig) {
  return {
    headers: config.headers,
    timeout: config.timeout,
    params: config.params,
  };
}

/**
 * Translate AxiosResponse<T> → HttpResponse<T>.
 *
 * Key translations:
 *   - Strip .statusText (Axios-specific, not in HttpResponse)
 *   - .data is kept (both have it, but it's important to explicitly map it
 *     — a future AxiosResponse change shouldn't silently break the contract)
 */
function toHttpResponse<T>(axiosResponse: {
  data: T;
  status: number;
  headers: Record<string, string>;
}): HttpResponse<T> {
  return {
    data: axiosResponse.data,
    status: axiosResponse.status,
    headers: axiosResponse.headers,
  };
}

/**
 * Normalize Axios errors → HttpClientError.
 *
 * In production this would catch actual AxiosError instances.
 * Here we normalize any caught error into the common shape.
 */
function normalizeError(error: unknown): HttpClientError {
  if (error instanceof HttpClientError) return error;
  if (error instanceof Error) {
    // Real code would check: if (axios.isAxiosError(error)) { ... }
    const status = (error as { response?: { status?: number } }).response?.status ?? 0;
    return new HttpClientError(error.message, status, `AXIOS_${status || 'ERROR'}`);
  }
  return new HttpClientError('Unknown error', 0, 'UNKNOWN_ERROR');
}
