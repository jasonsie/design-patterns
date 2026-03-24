/**
 * Builder Pattern — API Client Example
 * Shared types and interfaces for the example scenario.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type AuthConfig =
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'api-key'; header: string; key: string };

export interface HttpRequest {
  readonly url: string;
  readonly method: HttpMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly params: Readonly<Record<string, string>>;
  readonly body: unknown | undefined;
  readonly auth: AuthConfig | undefined;
  readonly timeoutMs: number;
}

export interface OrderItem {
  sku: string;
  qty: number;
  unitPriceCents: number;
}

export interface ShippingAddress {
  street: string;
  city: string;
  country: string;
}

export interface CreateOrderPayload {
  customerId: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
}

export interface MetricsEventPayload {
  event: string;
  orderId?: string;
  ts: number;
}

export interface ProductSearchParams {
  q: string;
  category?: string;
  page?: string;
  sortBy?: string;
}
