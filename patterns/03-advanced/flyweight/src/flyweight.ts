/**
 * Flyweight Pattern — Text Editor Character Rendering
 *
 * Intent (GoF): Use sharing to support large numbers of fine-grained objects
 * efficiently. A flyweight is a shared object that can be used in multiple
 * contexts simultaneously. The flyweight acts as an independent object in each
 * context — it's indistinguishable from an instance that is not shared.
 *
 * Participants:
 *   - CharacterStyle      : Flyweight — shared, immutable intrinsic state
 *   - CharacterStyleFactory : FlyweightFactory — cache/pool that returns shared instances
 *   - Character           : the object that uses a Flyweight; holds extrinsic state
 *   - TextDocument        : Context — holds many Characters, uses the factory
 *
 * Key concept:
 *   Intrinsic state  — stored IN the flyweight; shared, immutable (font, size, color)
 *   Extrinsic state  — passed TO the flyweight or stored outside (position, char value)
 */

// ─── Intrinsic State (Flyweight) ──────────────────────────────────────────────

/** The unique key that identifies a CharacterStyle configuration. */
export type StyleKey = string;

/**
 * CharacterStyle — the Flyweight.
 *
 * Contains ONLY intrinsic state: properties shared across every character
 * rendered with this style. Immutable by construction — no setters, all
 * fields are readonly. A single instance is reused for every character
 * that shares these properties, regardless of position or character value.
 */
export class CharacterStyle {
  /** Canonical key used by the factory to look up this instance in the pool. */
  readonly key: StyleKey;

  constructor(
    readonly font: string,
    readonly sizePt: number,
    readonly color: string,    // CSS hex or named color, e.g. '#1a1a1a'
    readonly bold: boolean,
    readonly italic: boolean,
  ) {
    this.key = CharacterStyle.makeKey(font, sizePt, color, bold, italic);
  }

  /** Build the canonical cache key from style properties. */
  static makeKey(
    font: string,
    sizePt: number,
    color: string,
    bold: boolean,
    italic: boolean,
  ): StyleKey {
    return `${font}|${sizePt}|${color}|${bold ? 'B' : '-'}|${italic ? 'I' : '-'}`;
  }

  /**
   * Render this style's CSS representation.
   * In a real DOM renderer you'd apply these to a canvas context or span element.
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

// ─── FlyweightFactory ─────────────────────────────────────────────────────────

/**
 * CharacterStyleFactory — the FlyweightFactory.
 *
 * Maintains a pool (Map) of CharacterStyle instances. When a caller requests a
 * style that already exists, the factory returns the existing shared instance.
 * Only when the style is truly new does it create one.
 *
 * This is the mechanism that produces memory savings: with 100,000 characters
 * across 5 unique styles, the factory holds exactly 5 CharacterStyle objects.
 */
export class CharacterStyleFactory {
  /** The flyweight pool — keyed by the canonical StyleKey. */
  private readonly pool = new Map<StyleKey, CharacterStyle>();

  /**
   * Return the shared CharacterStyle for the given properties.
   * Creates and caches a new one only on first request.
   */
  getStyle(
    font: string,
    sizePt: number,
    color: string,
    bold: boolean = false,
    italic: boolean = false,
  ): CharacterStyle {
    const key = CharacterStyle.makeKey(font, sizePt, color, bold, italic);

    if (!this.pool.has(key)) {
      this.pool.set(key, new CharacterStyle(font, sizePt, color, bold, italic));
    }

    // Non-null assertion is safe: we just ensured the key exists above.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return this.pool.get(key)!;
  }

  /** Number of unique CharacterStyle objects currently in the pool. */
  get poolSize(): number {
    return this.pool.size;
  }

  /** All styles currently cached, for inspection / diagnostics. */
  getPoolEntries(): ReadonlyMap<StyleKey, CharacterStyle> {
    return this.pool;
  }
}

// ─── Extrinsic State (Context Object) ────────────────────────────────────────

/**
 * Character — the object that uses a Flyweight.
 *
 * Holds ONLY extrinsic state: the character value and its position on the
 * page. These are unique per character instance and cannot be shared.
 *
 * The intrinsic state (how to render this character) lives in the shared
 * CharacterStyle flyweight, referenced here but not owned here.
 */
export class Character {
  constructor(
    /** The actual character glyph (e.g. 'A', 'g', ' '). */
    readonly char: string,
    /** X position in the document (pixels or arbitrary units). */
    readonly x: number,
    /** Y position in the document (pixels or arbitrary units). */
    readonly y: number,
    /**
     * Reference to the shared flyweight.
     * Many Character instances can point to the same CharacterStyle object.
     */
    readonly style: CharacterStyle,
  ) {}

  /**
   * Render the character to a string description.
   * In a real renderer this would draw to a canvas or emit DOM nodes.
   */
  render(): string {
    return `'${this.char}' at (${this.x},${this.y}) [${this.style.toCssString()}]`;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────

/**
 * TextDocument — the Context.
 *
 * Holds a large collection of Character objects. All characters with the
 * same visual style share a single CharacterStyle flyweight — the document
 * itself doesn't store one style object per character, only one per
 * distinct style combination that appears in the document.
 */
export class TextDocument {
  private readonly characters: Character[] = [];
  private readonly factory: CharacterStyleFactory;

  constructor(factory: CharacterStyleFactory) {
    this.factory = factory;
  }

  /**
   * Append a character to the document.
   * Resolves the CharacterStyle from the factory — sharing where possible.
   */
  addCharacter(
    char: string,
    x: number,
    y: number,
    font: string,
    sizePt: number,
    color: string,
    bold = false,
    italic = false,
  ): void {
    const style = this.factory.getStyle(font, sizePt, color, bold, italic);
    this.characters.push(new Character(char, x, y, style));
  }

  /** Total number of Character objects in the document. */
  get characterCount(): number {
    return this.characters.length;
  }

  /**
   * Number of unique CharacterStyle objects shared across all characters.
   * This should be much smaller than `characterCount` in a real document.
   */
  get uniqueStyleCount(): number {
    return this.factory.poolSize;
  }

  /**
   * Render a slice of the document for inspection.
   * Rendering all 100,000 characters would flood the console, so we cap it.
   */
  renderSlice(start: number, end: number): string[] {
    return this.characters.slice(start, end).map((c) => c.render());
  }

  /** Retrieve all characters (use carefully on large documents). */
  getCharacters(): readonly Character[] {
    return this.characters;
  }

  /**
   * Estimate the memory saved by flyweight sharing.
   *
   * Each CharacterStyle holds ~5 fields (rough estimate: 200 bytes).
   * Without flyweight: characterCount × 200 bytes.
   * With flyweight:    uniqueStyleCount × 200 bytes.
   */
  estimateMemorySavings(): {
    withoutFlyweight: string;
    withFlyweight: string;
    savedBytes: number;
    savedPercent: string;
  } {
    const bytesPerStyle = 200;
    const withoutFlyweight = this.characterCount * bytesPerStyle;
    const withFlyweight = this.uniqueStyleCount * bytesPerStyle;
    const savedBytes = withoutFlyweight - withFlyweight;
    const savedPercent = ((savedBytes / withoutFlyweight) * 100).toFixed(1);
    return {
      withoutFlyweight: `${(withoutFlyweight / 1024).toFixed(1)} KB`,
      withFlyweight: `${(withFlyweight / 1024).toFixed(1)} KB`,
      savedBytes,
      savedPercent: `${savedPercent}%`,
    };
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * createStylePool — Functional Flyweight Factory.
 *
 * The factory as a closure. Returns a `getStyle` function backed by a
 * private Map cache. Identical in mechanics to CharacterStyleFactory but
 * expressed without a class — useful in functional or module-level code.
 *
 * @example
 * const { getStyle, poolSize } = createStylePool();
 * const bold = getStyle('Arial', 14, '#000', true, false);
 * const sameBold = getStyle('Arial', 14, '#000', true, false);
 * console.log(bold === sameBold); // true — same object
 */
export function createStylePool(): {
  getStyle: (
    font: string,
    sizePt: number,
    color: string,
    bold?: boolean,
    italic?: boolean,
  ) => CharacterStyle;
  poolSize: () => number;
  poolEntries: () => ReadonlyMap<StyleKey, CharacterStyle>;
} {
  const pool = new Map<StyleKey, CharacterStyle>();

  function getStyle(
    font: string,
    sizePt: number,
    color: string,
    bold = false,
    italic = false,
  ): CharacterStyle {
    const key = CharacterStyle.makeKey(font, sizePt, color, bold, italic);
    if (!pool.has(key)) {
      pool.set(key, new CharacterStyle(font, sizePt, color, bold, italic));
    }
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return pool.get(key)!;
  }

  return {
    getStyle,
    poolSize: () => pool.size,
    poolEntries: () => pool,
  };
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Flyweight Pattern Demo — Text Editor Character Rendering');
  console.log('═══════════════════════════════════════════════════════');

  const factory = new CharacterStyleFactory();
  const doc = new TextDocument(factory);

  // Define a small palette of styles for the document
  const styles: Array<[string, number, string, boolean, boolean]> = [
    ['Arial',   12, '#1a1a1a', false, false],   // body text
    ['Arial',   12, '#1a1a1a', true,  false],   // bold
    ['Arial',   12, '#1a1a1a', false, true ],   // italic
    ['Georgia', 18, '#2c2c2c', true,  false],   // heading
    ['Courier', 11, '#555555', false, false],   // code
  ];

  const sampleChars = 'The quick brown fox jumps over the lazy dog.';
  const TOTAL_CHARACTERS = 10_000;

  console.log(`\n[Demo] Inserting ${TOTAL_CHARACTERS.toLocaleString()} characters across ${styles.length} unique styles...`);

  let x = 0;
  let y = 0;
  for (let i = 0; i < TOTAL_CHARACTERS; i++) {
    const charIndex = i % sampleChars.length;
    const styleIndex = Math.floor(i / sampleChars.length) % styles.length;
    const [font, sizePt, color, bold, italic] = styles[styleIndex];

    doc.addCharacter(sampleChars[charIndex], x, y, font, sizePt, color, bold, italic);
    x += 8;
    if (x > 800) { x = 0; y += 16; }
  }

  console.log(`\n[Doc] Total characters  : ${doc.characterCount.toLocaleString()}`);
  console.log(`[Doc] Unique styles      : ${doc.uniqueStyleCount} (not ${doc.characterCount.toLocaleString()}!)`);

  const savings = doc.estimateMemorySavings();
  console.log('\n[Memory savings estimate]');
  console.log(`  Without flyweight : ${savings.withoutFlyweight}`);
  console.log(`  With flyweight    : ${savings.withFlyweight}`);
  console.log(`  Saved             : ${(savings.savedBytes / 1024).toFixed(1)} KB (${savings.savedPercent})`);

  // Show that the same style is truly the same object (identity check)
  const style1 = factory.getStyle('Arial', 12, '#1a1a1a', false, false);
  const style2 = factory.getStyle('Arial', 12, '#1a1a1a', false, false);
  console.log(`\n[Identity] Same style object? ${style1 === style2} (reference equality)`);

  // Render a few characters to show extrinsic state is distinct
  console.log('\n[Slice] First 3 characters:');
  doc.renderSlice(0, 3).forEach((line) => console.log('  ', line));

  // ── Functional Variant ───────────────────────────────────────────────────
  console.log('\n── Functional Variant (createStylePool) ────────────────');
  const pool = createStylePool();

  const boldStyle    = pool.getStyle('Arial', 14, '#000000', true, false);
  const sameBold     = pool.getStyle('Arial', 14, '#000000', true, false);
  const italicStyle  = pool.getStyle('Arial', 14, '#000000', false, true);

  console.log(`[Pool] Pool size after 3 requests (2 unique): ${pool.poolSize()}`);
  console.log(`[Pool] bold === sameBold? ${boldStyle === sameBold}`);
  console.log(`[Pool] bold === italic? ${boldStyle === italicStyle}`);

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: 10,000 characters, only 5 style objects.');
  console.log('  The flyweight pool holds the intrinsic state once.');
  console.log('  Each Character holds only its unique position and char value.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
