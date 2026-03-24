/**
 * Memento Pattern — Image Editor Example
 * examples/image-editor/index.ts
 *
 * Entry point for the image-editor scenario.
 *
 * Run with:
 *   npx tsx patterns/03-advanced/memento/examples/image-editor/index.ts
 *
 * Demonstrates the full Memento workflow across five phases:
 *   1. Build up a multi-layer composition (Originator mutates state)
 *   2. Save a named checkpoint (Originator → Memento → Caretaker)
 *   3. Apply destructive edits
 *   4. Undo to the saved checkpoint (Caretaker returns memento → Originator restores)
 *   5. Multi-level undo with three consecutive snapshot + restore cycles
 */

import { ImageEditorService, HistoryService } from './services/index.js';
import { printBanner, printHeader, formatHistoryEntries } from './utils/index.js';

async function main(): Promise<void> {
  printBanner('Memento — Image Editor Undo / Redo Demo');

  const editor = new ImageEditorService('Background');
  const history = new HistoryService(50);

  // ── Phase 1: Build the initial composition ──────────────────────────────────

  printHeader('Phase 1: Building the composition');

  editor.addLayer('Shadows');
  editor.setFilter('brightness', 70);
  editor.setOpacity(95);
  editor.addLayer('Midtones');
  editor.setFilter('contrast', 55);
  editor.setBlendMode('multiply');

  console.log('\nCurrent state:');
  console.log(' ', editor.describe());

  // ── Phase 2: Checkpoint before risky edits ──────────────────────────────────

  printHeader('Phase 2: Save checkpoint before risky edits');

  const checkpoint = editor.save('stable composition');
  history.push(checkpoint);

  console.log(`\nHistory stack size: ${history.size()}`);
  console.log('Stored snapshots:');
  console.log(formatHistoryEntries(history.listEntries()));

  // ── Phase 3: Apply destructive edits ────────────────────────────────────────

  printHeader('Phase 3: Aggressive / destructive edits');

  editor.addLayer('VFX Overlay');
  editor.setFilter('sharpen', 98);
  editor.setFilter('saturation', 90);
  editor.setBlendMode('overlay');
  editor.setOpacity(45);

  console.log('\nState after destructive edits:');
  console.log(' ', editor.describe());

  // ── Phase 4: Undo to checkpoint ─────────────────────────────────────────────

  printHeader('Phase 4: Undo — restore to checkpoint');

  const snap = history.pop();
  if (snap) {
    editor.restore(snap);
    console.log('\nRestored successfully.');
  } else {
    console.log('\nNo snapshots available — nothing to undo.');
  }

  console.log('State after restore:');
  console.log(' ', editor.describe());

  // ── Phase 5: Multi-level undo ────────────────────────────────────────────────

  printHeader('Phase 5: Multi-level undo (three consecutive saves + undos)');

  const snapA = editor.save('step A');
  history.push(snapA);

  editor.addLayer('Highlights');
  editor.setFilter('bloom', 40);
  const snapB = editor.save('step B');
  history.push(snapB);

  editor.addLayer('Color Grade');
  editor.setFilter('hue-rotate', 30);
  const snapC = editor.save('step C');
  history.push(snapC);

  console.log(`\nHistory has ${history.size()} snapshots:`);
  console.log(formatHistoryEntries(history.listEntries()));

  // Undo three times, most-recent first
  for (let i = 1; i <= 3; i++) {
    const s = history.pop();
    if (s) {
      editor.restore(s);
      console.log(`\nUndo ${i}: restored to "${s.label}"`);
      console.log(' ', editor.describe());
    }
  }

  // ── Key observations ─────────────────────────────────────────────────────────

  printBanner('Key observations');
  console.log('  - HistoryService never read the contents of any memento');
  console.log('  - Only ImageEditorService.restore() accessed snapshot state');
  console.log('  - Each snapshot is a fully independent deep-frozen copy');
  console.log('  - The Caretaker only sees label + timestamp on each snapshot');
  console.log();
}

main().catch(console.error);
