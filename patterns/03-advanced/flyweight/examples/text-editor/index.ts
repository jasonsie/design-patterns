/**
 * Flyweight — Text Editor Example
 *
 * Scenario: A text editor renders 10,000 characters. Each character has a
 * position (extrinsic state) and a visual style (intrinsic state). Without
 * the Flyweight pattern every character object would carry a full copy of its
 * style. With Flyweight, all characters sharing the same font/size/color/bold/
 * italic combination reference the exact same CharacterStyle object.
 *
 * Run:
 *   npx tsx patterns/flyweight/examples/text-editor/index.ts
 */

import { CharacterStyleFactory } from './flyweights/index.js';
import { TextEditorService } from './services/index.js';
import {
  DOCUMENT_STYLES,
  formatStyleLabel,
  PAGE_LAYOUT,
  SAMPLE_TEXT,
  TOTAL_CHARACTERS,
} from './utils/index.js';

async function main(): Promise<void> {
  console.log('══════════════════════════════════════════════════════════════');
  console.log('  Flyweight — Text Editor: 10,000 characters, 5 unique styles');
  console.log('══════════════════════════════════════════════════════════════\n');

  // ── Step 1: Build the shared style pool ──────────────────────────────────

  const factory = new CharacterStyleFactory();
  const editor = new TextEditorService(factory);

  console.log(`Defined ${DOCUMENT_STYLES.length} distinct styles:`);
  DOCUMENT_STYLES.forEach((s, i) => {
    console.log(`  [${i + 1}] ${s.label.padEnd(12)} — ${formatStyleLabel(s)}`);
  });

  // ── Step 2: Insert 10,000 characters ─────────────────────────────────────

  console.log(`\nInserting ${TOTAL_CHARACTERS.toLocaleString()} characters...`);

  editor.populateDocument(SAMPLE_TEXT, DOCUMENT_STYLES, TOTAL_CHARACTERS, PAGE_LAYOUT);

  // ── Step 3: Verify the pool size ─────────────────────────────────────────

  console.log('\n── Results ─────────────────────────────────────────────────────');
  console.log(`Characters inserted    : ${editor.characterCount.toLocaleString()}`);
  console.log(`Unique style objects   : ${editor.uniqueStyleCount}  ← NOT ${editor.characterCount.toLocaleString()}`);

  // ── Step 4: Prove identity equality ──────────────────────────────────────

  console.log('\n── Identity Checks (reference equality) ────────────────────────');
  const bodyStyle1 = factory.getStyle('Arial', 12, '#1a1a1a', false, false);
  const bodyStyle2 = factory.getStyle('Arial', 12, '#1a1a1a', false, false);
  console.log(`Same body style object? ${bodyStyle1 === bodyStyle2}  (expected: true)`);

  const boldStyle = factory.getStyle('Arial', 12, '#1a1a1a', true, false);
  console.log(`Body === Bold?          ${bodyStyle1 === boldStyle}  (expected: false)`);

  // Characters separated by exactly `styles.length` positions cycle back to the
  // same style — confirm they share the same flyweight reference.
  const chars = editor.getCharacters();
  const styleOf0 = chars[0].style;
  const styleOfN = chars[DOCUMENT_STYLES.length].style;
  console.log(
    `chars[0].style === chars[${DOCUMENT_STYLES.length}].style?  ` +
    `${styleOf0 === styleOfN}  (expected: true)`,
  );

  // ── Step 5: Memory savings ────────────────────────────────────────────────

  console.log('\n── Memory Savings Estimate ─────────────────────────────────────');
  const savings = editor.estimateMemorySavings();
  console.log(`  Without Flyweight : ${savings.withoutFlyweight}`);
  console.log(`  With Flyweight    : ${savings.withFlyweight}`);
  console.log(`  Saved             : ${(savings.savedBytes / 1024).toFixed(1)} KB (${savings.savedPercent})`);

  // ── Step 6: Render a small slice ──────────────────────────────────────────

  console.log('\n── Sample Render (first 5 characters) ─────────────────────────');
  editor.renderSlice(0, 5).forEach((rendered, i) => {
    console.log(
      `  [${i}] '${rendered.char}' at (${rendered.position.x},${rendered.position.y}) [${rendered.cssString}]`,
    );
  });

  // ── Step 7: Pool contents ─────────────────────────────────────────────────

  console.log('\n── Style Pool Contents ─────────────────────────────────────────');
  factory.getPoolEntries().forEach((style, key) => {
    console.log(`  Key: ${key}`);
    console.log(`  CSS: ${style.toCssString()}`);
    console.log();
  });

  console.log('══════════════════════════════════════════════════════════════');
  console.log('  Flyweight achieved: 10,000 characters → 5 style objects');
  console.log('══════════════════════════════════════════════════════════════');
}

main().catch(console.error);
