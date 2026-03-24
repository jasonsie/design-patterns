// ─── Shopping Cart Domain Types ───────────────────────────────────────────────
// Pure type/interface declarations — zero implementation logic.

// ─── Value Types ──────────────────────────────────────────────────────────────

/** Price in smallest currency unit (e.g. TWD cents) */
export type Price = number;

/** Discount expressed as a multiplier: 0.9 = 10% off, 0.8 = 20% off */
export type DiscountRate = number;

export type Currency = 'TWD' | 'USD' | 'EUR' | 'JPY';

export interface Money {
  readonly amount: Price;
  readonly currency: Currency;
}

// ─── CartItem — the Component interface ───────────────────────────────────────

/**
 * CartItem — the Component.
 *
 * This is the uniform interface that both individual products (Leaf) and
 * product bundles (Composite) implement.
 *
 * SAFE DESIGN: add/remove/getChildren are NOT declared here — only on Bundle.
 * This means clients traversing the tree for prices/UI cannot accidentally
 * call child-management methods on a Product.
 *
 * The discriminant `kind` enables TypeScript narrowing without downcasting.
 */
export interface CartItem {
  readonly id: string;
  readonly name: string;

  /**
   * Discriminant for narrowing:
   *   - 'product' → leaf node (no children)
   *   - 'bundle'  → composite node (has children)
   */
  readonly kind: 'product' | 'bundle';

  /**
   * Get the base price of this item (before discounts).
   * For bundles: recursively sums children.
   */
  getBasePrice(): Price;

  /**
   * Get the final price after applying the item's own discount.
   * For bundles: applies bundle-level discount after summing children's final prices.
   */
  getFinalPrice(): Price;

  /**
   * Render this item as a UI tree node string at the given depth.
   * Bundles call renderUI() on each child (recursive).
   */
  renderUI(depth: number): string;

  /**
   * Return all direct children.
   * Products return []. Bundles return their items.
   * Declaring this on the Component avoids the need for downcasting
   * when building the UI tree — traversal is always uniform.
   */
  getChildren(): readonly CartItem[];
}

// ─── Discount ─────────────────────────────────────────────────────────────────

export interface Discount {
  /** Human-readable description shown in cart UI */
  readonly label: string;
  /** Multiplier applied to the price: 0.9 = 10% off */
  readonly rate: DiscountRate;
}

// ─── Cart Summary ─────────────────────────────────────────────────────────────

export interface CartSummary {
  readonly totalItems: number;
  readonly basePrice: Price;
  readonly finalPrice: Price;
  readonly totalSavings: Price;
  readonly currency: Currency;
}
