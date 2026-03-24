// Concrete Composite: a product bundle that contains CartItems (products or other bundles)
import type { CartItem, Price, Discount } from '../types/index.js';

/**
 * Bundle — the Composite node.
 *
 * A bundle groups CartItems together and applies an optional bundle-level
 * discount on top of whatever discounts its children already applied.
 *
 * Key behaviors:
 * 1. RECURSIVE price: getFinalPrice() sums children's getFinalPrice() values,
 *    then applies the bundle discount. This means discounts compound correctly
 *    across nested bundles.
 *
 * 2. UNIFORM interface: callers using CartItem never need to know if they're
 *    holding a Product or a Bundle — renderUI() and getPrice() work the same.
 *
 * 3. NESTING: a Bundle can contain other Bundles, enabling infinite depth.
 *    The "Ultimate Study Pack" can contain a "Course Bundle" which contains
 *    "TypeScript Pack" which contains individual courses. Price calculation
 *    just works through recursion.
 *
 * NOTE: add/remove/getChildren are declared on Bundle (not CartItem) — this is
 * the SAFE design. Tree-building code must hold a Bundle reference.
 * Tree-reading code (price, UI) uses the CartItem interface.
 */
export class Bundle implements CartItem {
  readonly kind = 'bundle' as const;

  private readonly items: CartItem[] = [];
  private readonly discount: Discount | null;

  constructor(
    readonly id: string,
    readonly name: string,
    discount?: Discount,
  ) {
    this.discount = discount ?? null;
  }

  // ── Child management (only on Bundle, not CartItem — SAFE design) ─────────

  add(item: CartItem): this {
    this.items.push(item);
    return this; // chainable for builder-style construction
  }

  remove(id: string): void {
    const index = this.items.findIndex(item => item.id === id);
    if (index === -1) {
      throw new Error(`Item not found in bundle "${this.name}": "${id}"`);
    }
    this.items.splice(index, 1);
  }

  // ── CartItem interface ─────────────────────────────────────────────────────

  getBasePrice(): Price {
    // Base price is the sum of ALL children's BASE prices (no discounts applied)
    return this.items.reduce((sum, item) => sum + item.getBasePrice(), 0);
  }

  getFinalPrice(): Price {
    // Step 1: Each child applies its own discounts recursively
    const childrenTotal = this.items.reduce(
      (sum, item) => sum + item.getFinalPrice(),
      0,
    );
    // Step 2: Bundle applies its own additional discount on top
    if (!this.discount) return childrenTotal;
    return Math.round(childrenTotal * this.discount.rate);
  }

  renderUI(depth: number): string {
    const indent = '  '.repeat(depth);
    const finalPrice = this.getFinalPrice();
    const basePrice = this.getBasePrice();

    const discountBadge = this.discount
      ? ` [${this.discount.label}]`
      : '';
    const savingsHint =
      finalPrice < basePrice
        ? ` (save $${((basePrice - finalPrice) / 100).toFixed(0)})`
        : '';

    const header = `${indent}▸ ${this.name}${discountBadge} — $${(finalPrice / 100).toFixed(0)}${savingsHint}`;

    // Recursive: ask each child to render itself at depth+1
    const childLines = this.items
      .map(item => item.renderUI(depth + 1))
      .join('\n');

    return childLines ? `${header}\n${childLines}` : header;
  }

  getChildren(): readonly CartItem[] {
    return [...this.items]; // defensive copy
  }

  /** Count total number of leaf products in this bundle (recursively) */
  getProductCount(): number {
    return this.items.reduce((count, item) => {
      if (item.kind === 'bundle') {
        return count + (item as Bundle).getProductCount();
      }
      return count + 1;
    }, 0);
  }
}
