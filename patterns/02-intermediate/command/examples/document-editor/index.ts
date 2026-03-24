/**
 * Command Pattern — Document Editor Example
 *
 * Run: npx tsx patterns/command/examples/document-editor/index.ts
 *
 * Scenario: A collaborative document editor where every user action
 * (insert, delete, format) is encapsulated as a Command object.
 * The DocumentEditor (Invoker) owns a generic history stack and calls
 * execute() / undo() without ever knowing what any specific command does.
 *
 * Steps demonstrated:
 *   1. Type a title
 *   2. Type body content
 *   3. Correct a typo (delete + insert)
 *   4. Apply inline formatting (bold + italic)
 *   5. Apply a heading macro (two sub-commands as one undoable unit)
 *   6. Inspect action history
 *   7. Undo the last 3 actions
 *   8. Redo the heading macro
 *   Functional variant: closure-based commands via FunctionalDocumentEditor
 */

import { EditorService, runFunctionalVariant } from './services/index.js';
import { printBanner, printStep, printSeparator, printHistory } from './utils/index.js';

function main(): void {
  printBanner('Command Pattern — Collaborative Document Editor');

  const service = new EditorService();

  // ── Step 1 ────────────────────────────────────────────────────────────────
  printStep(1, 'User types the document title');
  service.typeTitle();
  console.log('Content:', service.getContent());

  // ── Step 2 ────────────────────────────────────────────────────────────────
  printStep(2, 'User types body content');
  service.typeBody();
  console.log('Content:', service.getContent());

  // ── Step 3 ────────────────────────────────────────────────────────────────
  printStep(3, 'User corrects a typo (Charlie -> Charles)');
  service.correctTypo();
  console.log('Content:', service.getContent());

  // ── Step 4 ────────────────────────────────────────────────────────────────
  printStep(4, 'User bolds the title and italicises attendee names');
  service.applyInlineFormatting();
  console.log('Format spans:', service.getFormatSpans());

  // ── Step 5 ────────────────────────────────────────────────────────────────
  printStep(5, 'Apply heading macro (prefix + underline) as a single action');
  service.applyHeadingMacro();
  console.log('Content:', service.getContent());
  console.log('Format spans:', service.getFormatSpans().length, 'spans');

  // ── Step 6 ────────────────────────────────────────────────────────────────
  printStep(6, 'Action history (oldest -> newest)');
  printHistory(service.getHistory());

  // ── Step 7 ────────────────────────────────────────────────────────────────
  printStep(7, 'Undo x3 (heading macro, italic format, bold format)');
  service.undoTimes(3);
  console.log('Content:', service.getContent());
  console.log('Format spans:', service.getFormatSpans());
  console.log('Remaining history:', service.getHistory().length, 'commands');

  // ── Step 8 ────────────────────────────────────────────────────────────────
  printStep(8, 'Redo the heading macro');
  service.redoOnce();
  console.log('Content:', service.getContent());
  console.log('Format spans after redo:', service.getFormatSpans().length, 'spans');
  console.log('Redo stack remaining:', service.getRedoStack().length, 'commands');

  // ── Functional variant ────────────────────────────────────────────────────
  printSeparator('Functional Variant');
  runFunctionalVariant();

  // ── Summary ───────────────────────────────────────────────────────────────
  const snap = service.snapshot();
  printBanner('Summary');
  console.log('  DocumentEditor had zero changes across all action types.');
  console.log('  MacroCommand demonstrated Composite + Command in tandem.');
  console.log(`  Final document: ${snap.content.length} chars,`,
    `${snap.formatSpanCount} format spans,`,
    `${snap.historyLength} history entries.`);
}

main();
