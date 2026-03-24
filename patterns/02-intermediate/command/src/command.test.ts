import { describe, it, expect, beforeEach } from 'vitest';
import {
  Document,
  DocumentEditor,
  InsertTextCommand,
  DeleteTextCommand,
  FormatCommand,
  MacroCommand,
  FunctionalDocumentEditor,
  makeInsertCommand,
  makeDeleteCommand,
  type Command,
  type FunctionalCommand,
} from './command.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeEditor(): { document: Document; editor: DocumentEditor } {
  const document = new Document();
  const editor = new DocumentEditor(document);
  return { document, editor };
}

// ─── Test 1: Core Behavior — Execute, Undo, Redo ─────────────────────────────

describe('Command: core behavior — execute, undo, redo', () => {
  it('InsertTextCommand inserts text at the specified position', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    expect(document.content).toBe('Hello');
  });

  it('InsertTextCommand undo removes the inserted text exactly', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    editor.undo();
    expect(document.content).toBe('');
  });

  it('DeleteTextCommand removes the specified range', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello, world!'));
    editor.executeCommand(new DeleteTextCommand(document, 7, 12)); // delete "world"
    expect(document.content).toBe('Hello, !');
  });

  it('DeleteTextCommand undo restores the deleted text', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello, world!'));
    editor.executeCommand(new DeleteTextCommand(document, 7, 12));
    editor.undo();
    expect(document.content).toBe('Hello, world!');
  });

  it('FormatCommand adds a format span to the document', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    editor.executeCommand(new FormatCommand(document, 0, 5, 'bold'));
    expect(document.formatSpans).toHaveLength(1);
    expect(document.formatSpans[0]).toMatchObject({ start: 0, end: 5, style: 'bold' });
  });

  it('FormatCommand undo removes the span that was applied', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    editor.executeCommand(new FormatCommand(document, 0, 5, 'bold'));
    editor.undo();
    expect(document.formatSpans).toHaveLength(0);
  });

  it('redo re-applies a command that was undone', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    editor.undo();
    expect(document.content).toBe('');
    editor.redo();
    expect(document.content).toBe('Hello');
  });

  it('undo on empty history is a no-op', () => {
    const { document, editor } = makeEditor();
    expect(() => editor.undo()).not.toThrow();
    expect(document.content).toBe('');
  });

  it('redo on empty redo stack is a no-op', () => {
    const { document, editor } = makeEditor();
    expect(() => editor.redo()).not.toThrow();
  });
});

// ─── Test 2: History Management ───────────────────────────────────────────────

describe('Command: history management — stack discipline and state tracking', () => {
  it('getHistory returns descriptions in execution order', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'A'));
    editor.executeCommand(new InsertTextCommand(document, 1, 'B'));
    editor.executeCommand(new InsertTextCommand(document, 2, 'C'));
    const history = editor.getHistory();
    expect(history).toHaveLength(3);
    expect(history[0]).toContain('A');
    expect(history[1]).toContain('B');
    expect(history[2]).toContain('C');
  });

  it('executing a new command after undo clears the redo stack', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    editor.undo();
    // At this point redo stack has one entry
    expect(editor.getRedoStack()).toHaveLength(1);
    // Executing a new command should clear the redo stack
    editor.executeCommand(new InsertTextCommand(document, 0, 'World'));
    expect(editor.getRedoStack()).toHaveLength(0);
    // And the new command should be in history
    expect(editor.getHistory()).toHaveLength(1);
    expect(editor.getHistory()[0]).toContain('World');
  });

  it('multiple undo/redo cycles restore state correctly', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Hello'));
    editor.executeCommand(new InsertTextCommand(document, 5, ' world'));
    expect(document.content).toBe('Hello world');

    editor.undo();
    expect(document.content).toBe('Hello');
    editor.undo();
    expect(document.content).toBe('');

    editor.redo();
    expect(document.content).toBe('Hello');
    editor.redo();
    expect(document.content).toBe('Hello world');
  });

  it('getHistory length matches number of executed commands', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'A'));
    editor.executeCommand(new DeleteTextCommand(document, 0, 1));
    editor.executeCommand(new FormatCommand(document, 0, 0, 'italic'));
    expect(editor.getHistory()).toHaveLength(3);
  });

  it('undo shrinks history; redo grows it again', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'X'));
    editor.executeCommand(new InsertTextCommand(document, 1, 'Y'));
    expect(editor.getHistory()).toHaveLength(2);
    editor.undo();
    expect(editor.getHistory()).toHaveLength(1);
    editor.redo();
    expect(editor.getHistory()).toHaveLength(2);
  });
});

// ─── Test 3: MacroCommand — Composite Commands ────────────────────────────────

describe('Command: MacroCommand — composite commands execute and undo atomically', () => {
  it('MacroCommand executes all sub-commands in order', () => {
    const { document, editor } = makeEditor();
    const macro = new MacroCommand(
      'Build greeting',
      new InsertTextCommand(document, 0, 'Hello'),
      new InsertTextCommand(document, 5, ', '),
      new InsertTextCommand(document, 7, 'world'),
    );
    editor.executeCommand(macro);
    expect(document.content).toBe('Hello, world');
  });

  it('MacroCommand undo reverses all sub-commands in reverse order', () => {
    const { document, editor } = makeEditor();
    const macro = new MacroCommand(
      'Build greeting',
      new InsertTextCommand(document, 0, 'Hello'),
      new InsertTextCommand(document, 5, ', '),
      new InsertTextCommand(document, 7, 'world'),
    );
    editor.executeCommand(macro);
    editor.undo();
    expect(document.content).toBe('');
  });

  it('MacroCommand appears as a single entry in editor history', () => {
    const { document, editor } = makeEditor();
    const macro = new MacroCommand(
      'Compound action',
      new InsertTextCommand(document, 0, 'A'),
      new InsertTextCommand(document, 1, 'B'),
    );
    editor.executeCommand(macro);
    expect(editor.getHistory()).toHaveLength(1);
    expect(editor.getHistory()[0]).toBe('Compound action');
  });

  it('MacroCommand exposes sub-commands via getSubCommands()', () => {
    const { document } = makeEditor();
    const sub1 = new InsertTextCommand(document, 0, 'A');
    const sub2 = new InsertTextCommand(document, 1, 'B');
    const macro = new MacroCommand('Test macro', sub1, sub2);
    expect(macro.getSubCommands()).toHaveLength(2);
    expect(macro.getSubCommands()[0]).toBe(sub1);
    expect(macro.getSubCommands()[1]).toBe(sub2);
  });

  it('MacroCommand mixing insert and format — all effects applied and reversed', () => {
    const { document, editor } = makeEditor();
    editor.executeCommand(new InsertTextCommand(document, 0, 'Title'));
    const macro = new MacroCommand(
      'Style title',
      new InsertTextCommand(document, 0, '# '),
      new FormatCommand(document, 0, 7, 'bold'),
    );
    editor.executeCommand(macro);
    expect(document.content).toBe('# Title');
    expect(document.formatSpans).toHaveLength(1);
    editor.undo();
    expect(document.content).toBe('Title');
    expect(document.formatSpans).toHaveLength(0);
  });

  it('nested MacroCommand (macro within macro) executes and undoes correctly', () => {
    const { document, editor } = makeEditor();
    const inner = new MacroCommand(
      'Inner',
      new InsertTextCommand(document, 0, 'A'),
      new InsertTextCommand(document, 1, 'B'),
    );
    const outer = new MacroCommand('Outer', inner, new InsertTextCommand(document, 2, 'C'));
    editor.executeCommand(outer);
    expect(document.content).toBe('ABC');
    editor.undo();
    expect(document.content).toBe('');
  });
});

// ─── Test 4: Functional Variant ───────────────────────────────────────────────

describe('Command: functional variant — commands as plain objects', () => {
  it('makeInsertCommand inserts text and undo removes it', () => {
    const doc = new Document();
    const editor = new FunctionalDocumentEditor();
    editor.execute(makeInsertCommand(doc, 0, 'Hello'));
    expect(doc.content).toBe('Hello');
    editor.undo();
    expect(doc.content).toBe('');
  });

  it('makeDeleteCommand deletes range and undo restores text', () => {
    const doc = new Document();
    const editor = new FunctionalDocumentEditor();
    editor.execute(makeInsertCommand(doc, 0, 'Hello, world!'));
    const del = makeDeleteCommand(doc, 7, 12);
    editor.execute(del);
    expect(doc.content).toBe('Hello, !');
    editor.undo();
    expect(doc.content).toBe('Hello, world!');
  });

  it('FunctionalDocumentEditor redo re-applies undone command', () => {
    const doc = new Document();
    const editor = new FunctionalDocumentEditor();
    editor.execute(makeInsertCommand(doc, 0, 'TypeScript'));
    editor.undo();
    expect(doc.content).toBe('');
    editor.redo();
    expect(doc.content).toBe('TypeScript');
  });

  it('FunctionalDocumentEditor getHistory returns description strings', () => {
    const doc = new Document();
    const editor = new FunctionalDocumentEditor();
    editor.execute(makeInsertCommand(doc, 0, 'First'));
    editor.execute(makeInsertCommand(doc, 5, 'Second'));
    const history = editor.getHistory();
    expect(history).toHaveLength(2);
    expect(history[0]).toContain('First');
    expect(history[1]).toContain('Second');
  });

  it('plain FunctionalCommand object works without factory helpers', () => {
    const doc = new Document();
    const editor = new FunctionalDocumentEditor();
    let captured = '';
    const cmd: FunctionalCommand = {
      execute: () => {
        captured = 'done';
        doc.insert(0, 'X');
      },
      undo: () => {
        doc.delete(0, 1);
        captured = '';
      },
      description: 'Custom command',
    };
    editor.execute(cmd);
    expect(doc.content).toBe('X');
    expect(captured).toBe('done');
    editor.undo();
    expect(doc.content).toBe('');
    expect(captured).toBe('');
  });
});
