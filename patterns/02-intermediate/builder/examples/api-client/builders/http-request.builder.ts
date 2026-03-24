/**
 * HttpRequestBuilder — ConcreteBuilder (OOP variant).
 *
 * Accumulates configuration via a fluent API and assembles an immutable,
 * validated HttpRequest on build(). Solves the telescoping-constructor
 * problem: callers name each step rather than passing positional undefined args.
 */

import type { HttpMethod, AuthConfig, HttpRequest } from '../types/index.js';

export class HttpRequestBuilder {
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

  /** Merges additional headers — multiple calls accumulate rather than replace. */
  withHeaders(headers: Record<string, string>): this {
    this._headers = { ...this._headers, ...headers };
    return this;
  }

  /** Merges query-string parameters — multiple calls accumulate. */
  withParams(params: Record<string, string>): this {
    this._params = { ...this._params, ...params };
    return this;
  }

  /** Sets the request body and auto-injects Content-Type: application/json. */
  withBody(body: unknown): this {
    this._body = body;
    if (!this._headers['Content-Type']) {
      this._headers['Content-Type'] = 'application/json';
    }
    return this;
  }

  /** Attaches an auth credential and injects the corresponding header. */
  withAuth(auth: AuthConfig): this {
    this._auth = auth;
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
   * Assembles and freezes the HttpRequest Product.
   * Throws if url was never provided.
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
