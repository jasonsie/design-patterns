/**
 * TextEditorService — the Context.
 *
 * Orchestrates a large collection of characters, each of which holds extrinsic
 * state (glyph value + position) and a reference to a shared CharacterStyle
 * flyweight. All characters with identical visual style point to the exact same
 * CharacterStyle instance — the service never allocates one style object per
 * character.
 */

import { CharacterStyle, CharacterStyleFactory } from '../flyweights/index.js';
import type {
  CharacterStyleProps,
  MemorySavingsEstimate,
  PageLayout,
  RenderedCharacter,
} from '../types/index.js';

/** Internal representation of a single character placed in the document. */
interface InternalCharacter {
  char: string;
  x: number;
  y: number;
  /** Reference to the shared flyweight — NOT a per-character copy of the style. */
  style: CharacterStyle;
}

export class TextEditorService {
  private readonly characters: InternalCharacter[] = [];
  private readonly factory: CharacterStyleFactory;

  constructor(factory: CharacterStyleFactory) {
    this.factory = factory;
  }

  /**
   * Populate the document by inserting `total` characters drawn from
   * `sampleText`, cycling through the provided `styles` and advancing the
   * cursor according to `layout`.
   */
  populateDocument(
    sampleText: string,
    styles: CharacterStyleProps[],
    total: number,
    layout: PageLayout,
  ): void {
    let x = 0;
    let y = 0;

    for (let i = 0; i < total; i++) {
      const charValue = sampleText[i % sampleText.length];
      const styleConfig = styles[i % styles.length];

      const style = this.factory.getStyle(
        styleConfig.font,
        styleConfig.sizePt,
        styleConfig.color,
        styleConfig.bold,
        styleConfig.italic,
      );

      this.characters.push({ char: charValue, x, y, style });

      x += layout.charWidthPx;
      if (x >= layout.pageWidthPx) {
        x = 0;
        y += layout.lineHeightPx;
      }
    }
  }

  /** Total number of character objects in the document. */
  get characterCount(): number {
    return this.characters.length;
  }

  /**
   * Number of unique CharacterStyle flyweights shared across all characters.
   * Will be much smaller than `characterCount` in any realistic document.
   */
  get uniqueStyleCount(): number {
    return this.factory.poolSize;
  }

  /** Render a slice of the document for console inspection. */
  renderSlice(start: number, end: number): RenderedCharacter[] {
    return this.characters.slice(start, end).map((c) => ({
      char: c.char,
      position: { x: c.x, y: c.y },
      cssString: c.style.toCssString(),
    }));
  }

  /** Retrieve the raw character array (use carefully on large documents). */
  getCharacters(): readonly InternalCharacter[] {
    return this.characters;
  }

  /**
   * Estimate the memory saved by flyweight sharing.
   *
   * Rough heuristic: each CharacterStyle holds ~5 primitive fields ≈ 200 bytes.
   *   Without flyweight: characterCount × 200 bytes.
   *   With flyweight:    uniqueStyleCount × 200 bytes.
   */
  estimateMemorySavings(): MemorySavingsEstimate {
    const bytesPerStyle = 200;
    const withoutBytes = this.characterCount * bytesPerStyle;
    const withBytes = this.uniqueStyleCount * bytesPerStyle;
    const savedBytes = withoutBytes - withBytes;
    const savedPercent = ((savedBytes / withoutBytes) * 100).toFixed(1);

    return {
      withoutFlyweight: `${(withoutBytes / 1024).toFixed(1)} KB`,
      withFlyweight: `${(withBytes / 1024).toFixed(1)} KB`,
      savedBytes,
      savedPercent: `${savedPercent}%`,
    };
  }

  /** Expose the factory for identity checks and pool inspection in the demo. */
  getFactory(): CharacterStyleFactory {
    return this.factory;
  }
}
