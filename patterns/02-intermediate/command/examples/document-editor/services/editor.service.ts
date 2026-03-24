/**
 * EditorService — Invoker + orchestration layer for the document-editor example.
 *
 * Wraps DocumentEditor (the GoF Invoker) and Document (the GoF Receiver) into a
 * single façade that the demo runner calls.  This keeps index.ts clean and all
 * step-by-step scenario logic in one place.
 *
 * The service intentionally imports only the Command interface and the concrete
 * commands from the commands/ barrel — it never reaches into the Document's
 * internals directly.
 */

import {
  Document,
  DocumentEditor,
  FunctionalDocumentEditor,
  makeInsertCommand,
  makeDeleteCommand,
} from '../../../src/command.js';
import {
  InsertTextCommand,
  DeleteTextCommand,
  FormatCommand,
  MacroCommand,
} from '../commands/index.js';
import type { EditorSnapshot } from '../types/index.js';

export class EditorService {
  private readonly doc: Document;
  private readonly editor: DocumentEditor;

  constructor() {
    this.doc = new Document();
    this.editor = new DocumentEditor(this.doc);
  }

  // ── Step helpers ─────────────────────────────────────────────────────────────

  /** Step 1 — User types the document title. */
  typeTitle(): void {
    this.editor.executeCommand(new InsertTextCommand(this.doc, 0, 'Meeting Notes'));
  }

  /** Step 2 — User types the body content. */
  typeBody(): void {
    this.editor.executeCommand(
      new InsertTextCommand(this.doc, 13, '\nAttendees: Alice, Bob, Charlie'),
    );
  }

  /** Step 3 — User corrects a typo: "Charlie" -> "Charles". */
  correctTypo(): void {
    // "Charlie" occupies [37, 44) after "Meeting Notes\nAttendees: Alice, Bob, "
    this.editor.executeCommand(new DeleteTextCommand(this.doc, 37, 44)); // remove "Charlie"
    this.editor.executeCommand(new InsertTextCommand(this.doc, 37, 'Charles'));
  }

  /** Step 4 — User applies inline formatting to the title and attendee names. */
  applyInlineFormatting(): void {
    this.editor.executeCommand(new FormatCommand(this.doc, 0, 13, 'bold'));    // bold title
    this.editor.executeCommand(new FormatCommand(this.doc, 25, 44, 'italic')); // italic names: "Alice, Bob, Charles"
  }

  /** Step 5 — Apply a heading macro (prefix + underline) as one undoable action. */
  applyHeadingMacro(): void {
    const headingMacro = new MacroCommand(
      'Apply heading style',
      new InsertTextCommand(this.doc, 0, '# '),
      new FormatCommand(this.doc, 0, 15, 'underline'),
    );
    this.editor.executeCommand(headingMacro);
  }

  /** Step 6 — Undo the last N commands. */
  undoTimes(n: number): void {
    for (let i = 0; i < n; i++) {
      this.editor.undo();
    }
  }

  /** Step 7 — Redo the most recently undone command. */
  redoOnce(): void {
    this.editor.redo();
  }

  // ── Query helpers ─────────────────────────────────────────────────────────────

  getContent(): string {
    return this.doc.content;
  }

  getFormatSpans(): readonly import('../../../src/command.js').FormatSpan[] {
    return this.doc.formatSpans;
  }

  getHistory(): string[] {
    return this.editor.getHistory();
  }

  getRedoStack(): string[] {
    return this.editor.getRedoStack();
  }

  snapshot(): EditorSnapshot {
    return {
      content: this.doc.content,
      formatSpanCount: this.doc.formatSpans.length,
      historyLength: this.editor.getHistory().length,
      redoStackLength: this.editor.getRedoStack().length,
    };
  }
}

// ── Functional variant helper ─────────────────────────────────────────────────

/**
 * runFunctionalVariant — demonstrates the closure-based FunctionalCommand API
 * using FunctionalDocumentEditor.  Called from the entry-point index.ts.
 */
export function runFunctionalVariant(): void {
  const doc2 = new Document();
  const fnEditor = new FunctionalDocumentEditor();

  fnEditor.execute(makeInsertCommand(doc2, 0, 'Functional commands'));
  fnEditor.execute(makeInsertCommand(doc2, 19, ' are lightweight'));
  console.log('Content:', doc2.content);

  fnEditor.undo();
  console.log('After undo:', doc2.content);

  fnEditor.execute(makeDeleteCommand(doc2, 9, 19)); // delete "commands"
  console.log('After delete:', doc2.content);

  fnEditor.undo();
  console.log('After undo delete:', doc2.content);

  console.log('Functional history:', fnEditor.getHistory());
}
