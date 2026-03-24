/**
 * CharacterStyle — the Flyweight.
 *
 * Encapsulates the intrinsic (shared, immutable) state of a rendered character:
 * font family, size, color, bold, and italic. A single CharacterStyle instance
 * is reused by every character in the document that shares these properties,
 * regardless of that character's position or glyph value.
 *
 * Immutable by construction — all fields are readonly, no setters exist.
 */

import type { CssColor, FontFamily, StyleKey } from '../types/index.js';

export class CharacterStyle {
  /** Canonical pool key, derived deterministically from the style properties. */
  readonly key: StyleKey;

  constructor(
    readonly font: FontFamily,
    readonly sizePt: number,
    readonly color: CssColor,
    readonly bold: boolean,
    readonly italic: boolean,
  ) {
    this.key = CharacterStyle.makeKey(font, sizePt, color, bold, italic);
  }

  /** Build the canonical cache key from style properties. */
  static makeKey(
    font: FontFamily,
    sizePt: number,
    color: CssColor,
    bold: boolean,
    italic: boolean,
  ): StyleKey {
    return `${font}|${sizePt}|${color}|${bold ? 'B' : '-'}|${italic ? 'I' : '-'}`;
  }

  /**
   * Serialize this style as a CSS string.
   * In a real DOM renderer these properties would be applied to a canvas
   * context or a <span> element's style attribute.
   */
  toCssString(): string {
    const parts: string[] = [
      `font-family: ${this.font}`,
      `font-size: ${this.sizePt}pt`,
      `color: ${this.color}`,
    ];
    if (this.bold) parts.push('font-weight: bold');
    if (this.italic) parts.push('font-style: italic');
    return parts.join('; ');
  }
}
