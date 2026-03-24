import type { CartItem, CartSummary, Currency } from '../types/index.js';

/**
 * CartService — the Context / orchestration layer.
 *
 * Works exclusively with the CartItem interface — it NEVER imports Product or Bundle.
 * Whether a top-level cart item is a single product or a deeply nested bundle
 * makes no difference to CartService: it calls the same methods on both.
 *
 * This is the core benefit of Composite: the service is stable.
 * New CartItem implementations (GiftCard, Subscription, DigitalDownload)
 * can be added without touching CartService.
 *
 * CartService itself is NOT recursive — it only iterates top-level items.
 * The recursion lives in the Composite nodes (Bundle.getFinalPrice, Bundle.renderUI).
 * This separation of concerns is another key insight of the pattern.
 */
export class CartService {
  private readonly items: CartItem[] = [];

  constructor(private readonly currency: Currency = 'TWD') {}

  // ── Cart mutations ─────────────────────────────────────────────────────────

  /**
   * Add any CartItem — the service does not care if it's a Product or Bundle.
   * A Bundle containing nested bundles is treated identically to a single Product.
   */
  addItem(item: CartItem): void {
    this.items.push(item);
  }

  removeItem(id: string): void {
    const index = this.items.findIndex(i => i.id === id);
    if (index === -1) throw new Error(`Item not found in cart: "${id}"`);
    this.items.splice(index, 1);
  }

  // ── Cart queries ───────────────────────────────────────────────────────────

  /**
   * Calculate cart summary.
   *
   * Calls getBasePrice() and getFinalPrice() on each top-level item.
   * If that item is a Bundle, its getFinalPrice() recursively sums all
   * nested items — CartService never sees that complexity.
   */
  getSummary(): CartSummary {
    const basePrice = this.items.reduce((sum, item) => sum + item.getBasePrice(), 0);
    const finalPrice = this.items.reduce((sum, item) => sum + item.getFinalPrice(), 0);

    return {
      totalItems: this.items.length,
      basePrice,
      finalPrice,
      totalSavings: basePrice - finalPrice,
      currency: this.currency,
    };
  }

  /**
   * Get all items in the cart (top-level only).
   * CartService does not flatten bundles — the tree structure is preserved
   * for rendering.
   */
  getItems(): readonly CartItem[] {
    return [...this.items];
  }

  /**
   * Count the total number of leaf products across all items.
   * Demonstrates that we can traverse the tree recursively via getChildren()
   * without knowing the concrete types.
   */
  countLeafProducts(): number {
    return this.countLeaves(this.items);
  }

  private countLeaves(items: readonly CartItem[]): number {
    return items.reduce((count, item) => {
      if (item.kind === 'product') {
        return count + 1;
      }
      // Recurse into children — works for any nesting depth
      return count + this.countLeaves(item.getChildren());
    }, 0);
  }

  /**
   * Apply a site-wide discount multiplier to the current final price.
   * (E.g., a checkout coupon that stacks on top of all item discounts.)
   */
  applyCartDiscount(rate: number): number {
    const { finalPrice } = this.getSummary();
    return Math.round(finalPrice * rate);
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }
}
