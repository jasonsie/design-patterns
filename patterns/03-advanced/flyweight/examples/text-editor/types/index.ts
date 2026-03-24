/**
 * Flyweight — Text Editor Example
 * Shared types and interfaces
 */

/** CSS hex or named color, e.g. '#1a1a1a' */
export type CssColor = string;

/** Font family name */
export type FontFamily = string;

/** Canonical key that uniquely identifies a CharacterStyle configuration */
export type StyleKey = string;

/** Intrinsic style properties that can be shared across many characters */
export interface CharacterStyleProps {
  font: FontFamily;
  sizePt: number;
  color: CssColor;
  bold: boolean;
  italic: boolean;
  /** Human-readable label (e.g. 'Body text', 'Heading') */
  label: string;
}

/** Extrinsic state: position of a single character on the page */
export interface CharacterPosition {
  x: number;
  y: number;
}

/** A rendered character descriptor returned by render() */
export interface RenderedCharacter {
  char: string;
  position: CharacterPosition;
  cssString: string;
}

/** Memory usage estimate produced by the document */
export interface MemorySavingsEstimate {
  withoutFlyweight: string;
  withFlyweight: string;
  savedBytes: number;
  savedPercent: string;
}

/** Layout constants for wrapping text within a page */
export interface PageLayout {
  charWidthPx: number;
  lineHeightPx: number;
  pageWidthPx: number;
}
