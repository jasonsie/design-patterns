import { describe, it, expect, beforeEach } from 'vitest';
import {
  CharacterStyle,
  CharacterStyleFactory,
  Character,
  TextDocument,
  createStylePool,
  type StyleKey,
} from './flyweight.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const BODY_FONT   = 'Arial';
const BODY_SIZE   = 12;
const BODY_COLOR  = '#1a1a1a';

const CODE_FONT   = 'Courier';
const CODE_SIZE   = 11;
const CODE_COLOR  = '#555555';

// ─── Test 1: Flyweight Identity — Factory Returns the Same Object ─────────────

describe('CharacterStyleFactory: flyweight identity', () => {
  let factory: CharacterStyleFactory;

  beforeEach(() => {
    factory = new CharacterStyleFactory();
  });

  it('returns the exact same object reference for identical style properties', () => {
    const s1 = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);
    const s2 = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);

    expect(s1).toBe(s2); // reference equality, not just deep equal
  });

  it('returns different objects for styles that differ in any single property', () => {
    const plain  = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);
    const bold   = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, true,  false);
    const italic = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, false, true);
    const larger = factory.getStyle(BODY_FONT, 14,        BODY_COLOR, false, false);

    expect(plain).not.toBe(bold);
    expect(plain).not.toBe(italic);
    expect(plain).not.toBe(larger);
    expect(bold).not.toBe(italic);
  });

  it('pool size grows by exactly 1 per unique style, regardless of how many times requested', () => {
    expect(factory.poolSize).toBe(0);

    factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    expect(factory.poolSize).toBe(1);

    // Requesting the same style 100 more times must NOT grow the pool
    for (let i = 0; i < 100; i++) {
      factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    }
    expect(factory.poolSize).toBe(1);

    factory.getStyle(CODE_FONT, CODE_SIZE, CODE_COLOR);
    expect(factory.poolSize).toBe(2);
  });

  it('defaults bold and italic to false when omitted', () => {
    const withDefaults  = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    const withExplicit  = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);

    expect(withDefaults).toBe(withExplicit);
    expect(withDefaults.bold).toBe(false);
    expect(withDefaults.italic).toBe(false);
  });
});

// ─── Test 2: CharacterStyle — Intrinsic State and Immutability ────────────────

describe('CharacterStyle: intrinsic state', () => {
  it('exposes all intrinsic properties as readonly', () => {
    const style = new CharacterStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, true, false);

    expect(style.font).toBe(BODY_FONT);
    expect(style.sizePt).toBe(BODY_SIZE);
    expect(style.color).toBe(BODY_COLOR);
    expect(style.bold).toBe(true);
    expect(style.italic).toBe(false);
  });

  it('generates the same key for the same inputs (stable hashing)', () => {
    const key1: StyleKey = CharacterStyle.makeKey(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);
    const key2: StyleKey = CharacterStyle.makeKey(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);

    expect(key1).toBe(key2);
  });

  it('generates distinct keys when any property differs', () => {
    const key  = CharacterStyle.makeKey(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);
    const bold = CharacterStyle.makeKey(BODY_FONT, BODY_SIZE, BODY_COLOR, true,  false);
    const big  = CharacterStyle.makeKey(BODY_FONT, 24,        BODY_COLOR, false, false);

    expect(key).not.toBe(bold);
    expect(key).not.toBe(big);
    expect(bold).not.toBe(big);
  });

  it('produces a valid CSS string from toCssString()', () => {
    const style = new CharacterStyle('Georgia', 18, '#333', true, true);
    const css = style.toCssString();

    expect(css).toContain('font-family: Georgia');
    expect(css).toContain('font-size: 18pt');
    expect(css).toContain('color: #333');
    expect(css).toContain('font-weight: bold');
    expect(css).toContain('font-style: italic');
  });

  it('omits bold/italic from CSS string when false', () => {
    const style = new CharacterStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, false, false);
    const css = style.toCssString();

    expect(css).not.toContain('font-weight');
    expect(css).not.toContain('font-style');
  });
});

// ─── Test 3: Character — Extrinsic State and Shared Style Reference ───────────

describe('Character: extrinsic state + flyweight reference', () => {
  let factory: CharacterStyleFactory;

  beforeEach(() => {
    factory = new CharacterStyleFactory();
  });

  it('stores its own unique position (extrinsic state)', () => {
    const style = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    const charA = new Character('A', 10, 20, style);
    const charB = new Character('A', 50, 20, style);

    // Same character and style, but different positions
    expect(charA.x).toBe(10);
    expect(charB.x).toBe(50);
    expect(charA.style).toBe(charB.style); // shared flyweight
  });

  it('render() includes character, position, and style', () => {
    const style = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, true, false);
    const ch = new Character('Z', 100, 200, style);
    const rendered = ch.render();

    expect(rendered).toContain("'Z'");
    expect(rendered).toContain('100');
    expect(rendered).toContain('200');
    expect(rendered).toContain(BODY_FONT);
  });

  it('multiple characters share the identical flyweight style object', () => {
    const style = factory.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);

    const chars = 'Hello'.split('').map((c, i) => new Character(c, i * 8, 0, style));

    // All five Character instances reference the exact same CharacterStyle object
    chars.forEach((c) => expect(c.style).toBe(style));
    // Pool still has just one entry
    expect(factory.poolSize).toBe(1);
  });
});

// ─── Test 4: TextDocument — Memory Savings at Scale ──────────────────────────

describe('TextDocument: memory efficiency with many characters', () => {
  it('inserts 1,000 characters but creates only the unique styles needed', () => {
    const factory = new CharacterStyleFactory();
    const doc = new TextDocument(factory);

    const charSet = 'abcdefghijklmnopqrstuvwxyz';
    const styleConfigs: Array<[string, number, string, boolean, boolean]> = [
      [BODY_FONT, BODY_SIZE, BODY_COLOR, false, false],
      [BODY_FONT, BODY_SIZE, BODY_COLOR, true,  false],
      [CODE_FONT, CODE_SIZE, CODE_COLOR, false, false],
    ];

    for (let i = 0; i < 1000; i++) {
      const [font, size, color, bold, italic] = styleConfigs[i % styleConfigs.length];
      doc.addCharacter(charSet[i % charSet.length], i * 8, 0, font, size, color, bold, italic);
    }

    expect(doc.characterCount).toBe(1000);
    expect(doc.uniqueStyleCount).toBe(3); // only 3 unique styles, not 1000
  });

  it('memory savings estimate reflects the gap between character count and style count', () => {
    const factory = new CharacterStyleFactory();
    const doc = new TextDocument(factory);

    // 500 characters, all the same style
    for (let i = 0; i < 500; i++) {
      doc.addCharacter('x', i, 0, BODY_FONT, BODY_SIZE, BODY_COLOR);
    }

    const savings = doc.estimateMemorySavings();

    // Without flyweight: 500 style objects; with: 1
    expect(savings.savedBytes).toBe(499 * 200);
    expect(savings.savedPercent).toBe('99.8%');
  });

  it('renderSlice returns a bounded subset of rendered characters', () => {
    const factory = new CharacterStyleFactory();
    const doc = new TextDocument(factory);

    'Hello'.split('').forEach((c, i) => {
      doc.addCharacter(c, i * 8, 0, BODY_FONT, BODY_SIZE, BODY_COLOR);
    });

    const slice = doc.renderSlice(1, 3);
    expect(slice).toHaveLength(2);
    expect(slice[0]).toContain("'e'");
    expect(slice[1]).toContain("'l'");
  });

  it('verifies that two characters at different positions share the same style object', () => {
    const factory = new CharacterStyleFactory();
    const doc = new TextDocument(factory);

    doc.addCharacter('A', 0,  0, BODY_FONT, BODY_SIZE, BODY_COLOR);
    doc.addCharacter('B', 10, 0, BODY_FONT, BODY_SIZE, BODY_COLOR);

    const chars = doc.getCharacters();
    // Same intrinsic state → same flyweight reference
    expect(chars[0].style).toBe(chars[1].style);
    // Different extrinsic state
    expect(chars[0].char).toBe('A');
    expect(chars[1].char).toBe('B');
    expect(chars[0].x).toBe(0);
    expect(chars[1].x).toBe(10);
  });
});

// ─── Test 5: Functional Variant — createStylePool ────────────────────────────

describe('createStylePool: functional flyweight factory', () => {
  it('returns the same object for repeated calls with identical arguments', () => {
    const { getStyle } = createStylePool();

    const s1 = getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, true, false);
    const s2 = getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR, true, false);

    expect(s1).toBe(s2);
  });

  it('pool size accurately reflects the number of unique styles created', () => {
    const { getStyle, poolSize } = createStylePool();

    expect(poolSize()).toBe(0);

    getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR); // duplicate — no growth
    getStyle(CODE_FONT, CODE_SIZE, CODE_COLOR);

    expect(poolSize()).toBe(2);
  });

  it('each pool instance maintains an independent cache', () => {
    const poolA = createStylePool();
    const poolB = createStylePool();

    const fromA = poolA.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    const fromB = poolB.getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);

    // Same properties but different pool instances → different object references
    expect(fromA).not.toBe(fromB);
    // Logically equal though
    expect(fromA.font).toBe(fromB.font);
    expect(fromA.sizePt).toBe(fromB.sizePt);
  });

  it('poolEntries exposes the internal map for diagnostics', () => {
    const { getStyle, poolEntries } = createStylePool();

    getStyle(BODY_FONT, BODY_SIZE, BODY_COLOR);
    getStyle(CODE_FONT, CODE_SIZE, CODE_COLOR);

    const entries = poolEntries();
    expect(entries.size).toBe(2);
  });
});
