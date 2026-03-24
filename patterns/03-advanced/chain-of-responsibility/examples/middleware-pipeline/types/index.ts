/**
 * Shared types for the Middleware Pipeline example.
 *
 * Re-exports the core domain types from the pattern's source and
 * declares any example-specific supplementary types.
 */

export type {
  HttpMethod,
  HttpRequest,
  HttpResponse,
  Handler,
  Middleware,
} from '../../../src/chain-of-responsibility.js';
