// Concrete Leaf: an individual product with a fixed price and optional discount
import type { CartItem, Price, Discount } from '../types/index.js';

/**
 * Product — the Leaf node.
 *
 * A single, indivisible item in the cart.
 * It has no children — getChildren() returns an empty array.
 * Its price is its own base price multiplied by its discount rate.
 *
 * In a real e-commerce system, a Product would have an SKU, inventory count,
 * weight, and shipping class. We model only what's needed for the Composite
 * pattern demonstration.
 */
export class Product implements CartItem {
  readonly kind = 'product' as const;

  private readonly discount: Discount | null;

  constructor(
    readonly id: string,
    readonly name: string,
    private readonly basePrice: Price,
    discount?: Discount,
  ) {
    this.discount = discount ?? null;
  }

  getBasePrice(): Price {
    return this.basePrice;
  }

  getFinalPrice(): Price {
    if (!this.discount) return this.basePrice;
    return Math.round(this.basePrice * this.discount.rate);
  }

  renderUI(depth: number): string {
    const indent = '  '.repeat(depth);
    const finalPrice = this.getFinalPrice();
    const discountBadge = this.discount
      ? ` [${this.discount.label}]`
      : '';
    const strikethrough = this.discount
      ? ` (was $${(this.basePrice / 100).toFixed(0)})`
      : '';
    return `${indent}• ${this.name}${discountBadge} — $${(finalPrice / 100).toFixed(0)}${strikethrough}`;
  }

  getChildren(): readonly CartItem[] {
    return []; // Leaf: no children
  }
}
