/**
 * Flyweights barrel — exports the CharacterStyle flyweight and its factory.
 *
 * CharacterStyleFactory is the FlyweightFactory: it maintains the pool of
 * shared CharacterStyle instances and is the single access point for
 * obtaining (or creating) a style object.
 */

export { CharacterStyle } from './character-style.flyweight.js';

import { CharacterStyle } from './character-style.flyweight.js';
import type { CssColor, FontFamily, StyleKey } from '../types/index.js';

/**
 * CharacterStyleFactory — the FlyweightFactory.
 *
 * Keeps a Map<StyleKey, CharacterStyle> pool. On each `getStyle()` call:
 *   - If a matching style already exists in the pool, returns that instance.
 *   - Otherwise creates a new CharacterStyle, stores it, then returns it.
 *
 * With 10,000 characters across 5 unique styles the pool never grows beyond
 * 5 objects — that is the core memory benefit of the Flyweight pattern.
 */
export class CharacterStyleFactory {
  private readonly pool = new Map<StyleKey, CharacterStyle>();

  /**
   * Return the shared CharacterStyle for the given properties.
   * Creates and caches a new instance only on the first request for a key.
   */
  getStyle(
    font: FontFamily,
    sizePt: number,
    color: CssColor,
    bold = false,
    italic = false,
  ): CharacterStyle {
    const key = CharacterStyle.makeKey(font, sizePt, color, bold, italic);

    if (!this.pool.has(key)) {
      this.pool.set(key, new CharacterStyle(font, sizePt, color, bold, italic));
    }

    // Non-null assertion is safe: we ensured the key exists in the block above.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return this.pool.get(key)!;
  }

  /** Number of unique CharacterStyle objects currently held in the pool. */
  get poolSize(): number {
    return this.pool.size;
  }

  /** Expose the full pool for diagnostics / pool-contents reporting. */
  getPoolEntries(): ReadonlyMap<StyleKey, CharacterStyle> {
    return this.pool;
  }
}
