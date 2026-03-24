/**
 * Composite Pattern — Real-World Example
 * Domain: E-Commerce Shopping Cart with Nested Product Bundles
 *
 * Run: npx tsx patterns/composite/examples/shopping-cart/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Composite):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   function calculateCartTotal(cart: CartItem[]): number {
 *     let total = 0;
 *     for (const item of cart) {
 *       if (item.type === 'product') {
 *         total += item.price * item.discount;
 *       } else if (item.type === 'bundle') {
 *         for (const child of item.items) {
 *           if (child.type === 'product') {
 *             total += child.price * child.discount * item.bundleDiscount;
 *           } else if (child.type === 'bundle') {
 *             // Another level of nesting? Copy-paste the logic again...
 *             // This is O(depth) code duplication. Breaks at depth > 2.
 *           }
 *         }
 *       }
 *     }
 *     return total;
 *   }
 *
 * Problems with the above:
 *   1. Breaks at depth > 2 unless you manually add more else-if branches
 *   2. CartService knows Product, Bundle, NestedBundle — coupled to all types
 *   3. Every new item type (Subscription, GiftCard) requires modifying CartService
 *   4. The rendering logic has the same problem: if-else chains that mirror the data
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Composite pattern):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Treat individual products and bundles as the same CartItem interface.
 * Bundle.getFinalPrice() sums its children's getFinalPrice() values — any
 * depth of nesting resolves correctly through recursion.
 * CartService only ever calls CartItem methods — it never inspects the type.
 */

import { Product, Bundle } from './components/index.js';
import { CartService } from './services/index.js';
import { formatPrice, formatReceipt, renderTree, separator } from './utils/index.js';

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Composite Pattern — E-Commerce Shopping Cart Demo      ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const cart = new CartService('TWD');

  // ── Scene 1: Single products (Leaf nodes) ─────────────────────────────────

  separator('Scene 1: Add individual products (Leaf nodes)');

  const typescriptCourse = new Product(
    'ts-course',
    'TypeScript Masterclass',
    199900, // TWD 1,999
  );

  const nodeCourse = new Product(
    'node-course',
    'Node.js Deep Dive',
    149900, // TWD 1,499
    { label: '10% off', rate: 0.9 },
  );

  cart.addItem(typescriptCourse);
  cart.addItem(nodeCourse);

  console.log('\n' + renderTree(cart.getItems()));
  console.log('\n' + formatReceipt(cart.getSummary()));

  // ── Scene 2: A simple bundle (Composite node) ─────────────────────────────

  separator('Scene 2: Add a product bundle (Composite with bundle discount)');

  // Build a "React Bundle" — composite containing leaf products
  const reactBundle = new Bundle(
    'react-bundle',
    'React Complete Bundle',
    { label: '20% off bundle', rate: 0.8 }, // extra 20% off when bought together
  );

  reactBundle
    .add(new Product('react-basics', 'React Fundamentals', 99900))
    .add(new Product('react-advanced', 'Advanced React Patterns', 129900))
    .add(new Product('redux-course', 'Redux & State Management', 89900));

  const cart2 = new CartService('TWD');
  cart2.addItem(reactBundle);

  console.log('\n' + renderTree(cart2.getItems()));
  console.log('\n' + formatReceipt(cart2.getSummary()));

  // ── Scene 3: Nested bundles (bundle inside bundle) ────────────────────────

  separator('Scene 3: Nested bundles — "Ultimate Full-Stack Pack" (bundle inside bundle)');

  /**
   * This demonstrates the core power of Composite:
   * The "Ultimate Full-Stack Pack" is a bundle that contains:
   *   - a TypeScript course (Leaf)
   *   - a "React Bundle"    (Composite — same reactBundle from above)
   *   - a "Backend Bundle"  (Composite — bundle inside bundle)
   *
   * CartService.getSummary() calls getFinalPrice() on the top-level bundle.
   * That recursively calls getFinalPrice() on the React Bundle,
   * which recursively calls getFinalPrice() on each course.
   *
   * The price calculation works correctly at any nesting depth.
   * CartService never knows how deep the nesting is.
   */

  const backendBundle = new Bundle(
    'backend-bundle',
    'Backend Engineering Bundle',
    { label: '15% off bundle', rate: 0.85 },
  );

  backendBundle
    .add(new Product('node-advanced', 'Node.js Advanced Patterns', 169900))
    .add(new Product('postgres-course', 'PostgreSQL Mastery', 139900))
    .add(new Product('docker-course', 'Docker & Kubernetes', 159900));

  // The "Ultimate" bundle contains bundles inside bundles
  const ultimatePack = new Bundle(
    'ultimate-pack',
    'Ultimate Full-Stack Developer Pack',
    { label: 'Extra 10% off', rate: 0.9 }, // 10% off on top of all inner discounts
  );

  ultimatePack
    .add(new Product('ts-masterclass', 'TypeScript Masterclass', 199900))
    .add(reactBundle)      // Composite inside Composite
    .add(backendBundle);   // Another Composite inside Composite

  const cart3 = new CartService('TWD');
  cart3.addItem(ultimatePack);

  console.log('\n' + renderTree(cart3.getItems()));
  console.log('\n' + formatReceipt(cart3.getSummary()));

  const summary3 = cart3.getSummary();
  console.log(
    `\n  Leaf products in bundle: ${cart3.countLeafProducts()} courses`,
  );

  // ── Scene 4: Mixed cart — products and bundles side by side ───────────────

  separator('Scene 4: Real cart — individual products AND bundles together');

  /**
   * CartService adds each top-level item uniformly.
   * Whether the item is a Product or a Bundle makes zero difference.
   * This is the Composite promise: clients treat part and whole identically.
   */
  const cart4 = new CartService('TWD');

  // Add a standalone product
  cart4.addItem(new Product(
    'git-course',
    'Git & GitHub Mastery',
    79900,
    { label: '5% off', rate: 0.95 },
  ));

  // Add the React bundle
  cart4.addItem(reactBundle);

  // Add another standalone product
  cart4.addItem(new Product(
    'testing-course',
    'Testing with Vitest & Jest',
    99900,
  ));

  console.log('\n' + renderTree(cart4.getItems()));
  console.log('\n' + formatReceipt(cart4.getSummary()));

  // ── Scene 5: Uniform traversal — countLeafProducts ────────────────────────

  separator('Scene 5: Uniform traversal — counting leaf products across nested tree');

  const cart5 = new CartService('TWD');
  cart5.addItem(ultimatePack); // 1 ts + 3 react + 3 backend = 7 leaf products

  const standaloneProduct = new Product('sql-course', 'SQL Fundamentals', 89900);
  cart5.addItem(standaloneProduct); // +1 leaf product = 8 total

  const leafCount = cart5.countLeafProducts();
  const summary5 = cart5.getSummary();

  console.log(`\n  Total leaf products (CartService never inspects types): ${leafCount}`);
  console.log(`  Total items at top level: ${summary5.totalItems}`);
  console.log(`  Final price: ${formatPrice(summary5.finalPrice, 'TWD')}`);

  // ── Summary ───────────────────────────────────────────────────────────────

  separator('Summary — What Composite achieved');

  console.log(`
  CartService was written ONCE and never modified.
  It handled all these cases with the same CartItem interface:

    ✓ Individual products (Leaf)
    ✓ Product bundles with discounts (Composite)
    ✓ Bundles containing other bundles (nested Composite, 3 levels deep)
    ✓ Mixed carts with both products and bundles

  Price calculation:
    - Leaf: return own price × own discount
    - Composite: sum children's final prices, then apply bundle discount
    - Nesting depth: unlimited — recursion handles it automatically

  CartService.getSummary() called item.getFinalPrice() uniformly.
  It never checked: "is this a Product or a Bundle?"
  `);
}

main().catch(console.error);
