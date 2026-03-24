/**
 * Command Pattern — Collaborative Document Editor Domain
 *
 * Intent (GoF): Encapsulate a request as an object, thereby letting you
 * parameterize clients with different requests, queue or log requests,
 * and support undoable operations.
 *
 * Participants:
 *   - Command            : the Command interface (execute, undo, getDescription)
 *   - Document           : the Receiver — the document being edited
 *   - InsertTextCommand  : ConcreteCommand — inserts text at a position
 *   - DeleteTextCommand  : ConcreteCommand — removes a range of text
 *   - FormatCommand      : ConcreteCommand — applies bold/italic formatting
 *   - MacroCommand       : CompositeCommand — a sequence of other commands
 *   - DocumentEditor     : the Invoker — owns the history and redo stacks
 */

// ─── Command Interface ────────────────────────────────────────────────────────

/**
 * Command — the stable abstraction every concrete command must satisfy.
 *
 * The Invoker (DocumentEditor) only depends on this interface.
 * It never imports or references any concrete command class.
 */
export interface Command {
  /** Execute the operation, applying its effect to the Receiver. */
  execute(): void;

  /**
   * Reverse the effect of a previous execute() call.
   * The command is responsible for storing enough state to perform the undo.
   */
  undo(): void;

  /** Human-readable description — used in history lists and logs. */
  getDescription(): string;
}

// ─── Receiver: Document ───────────────────────────────────────────────────────

/**
 * FormatSpan — tracks a formatting mark applied to a character range.
 */
export interface FormatSpan {
  readonly start: number;
  readonly end: number;
  readonly style: 'bold' | 'italic' | 'underline';
}

/**
 * Document — the Receiver.
 *
 * The Receiver knows how to perform each low-level operation.
 * Commands delegate to the Receiver rather than performing work themselves.
 * This keeps commands thin and the domain logic in one place.
 */
export class Document {
  private _content: string = '';
  private _cursor: number = 0;
  private _formatSpans: FormatSpan[] = [];

  /** Current text content of the document. */
  get content(): string {
    return this._content;
  }

  /** Current cursor position (index into content string). */
  get cursor(): number {
    return this._cursor;
  }

  /** Active format spans. */
  get formatSpans(): readonly FormatSpan[] {
    return this._formatSpans;
  }

  /**
   * Insert text at the given position.
   * Moves the cursor to end of inserted text.
   */
  insert(position: number, text: string): void {
    const clamped = Math.max(0, Math.min(position, this._content.length));
    this._content =
      this._content.slice(0, clamped) + text + this._content.slice(clamped);
    this._cursor = clamped + text.length;
    // Shift any format spans that start at or after the insertion point
    this._formatSpans = this._formatSpans.map(span =>
      span.start >= clamped
        ? { ...span, start: span.start + text.length, end: span.end + text.length }
        : span.end > clamped
          ? { ...span, end: span.end + text.length }
          : span,
    );
    console.log(`[Document] Inserted "${text}" at position ${clamped}`);
  }

  /**
   * Delete characters in [start, end).
   * Returns the deleted text so the command can cache it for undo.
   */
  delete(start: number, end: number): string {
    const s = Math.max(0, Math.min(start, this._content.length));
    const e = Math.max(s, Math.min(end, this._content.length));
    const deleted = this._content.slice(s, e);
    this._content = this._content.slice(0, s) + this._content.slice(e);
    this._cursor = s;
    // Remove or shrink spans that overlap the deleted region
    const len = e - s;
    this._formatSpans = this._formatSpans
      .filter(span => span.start < s || span.end > e) // keep spans outside range
      .map(span => {
        if (span.end <= s) return span; // entirely before deletion
        if (span.start >= e) return { ...span, start: span.start - len, end: span.end - len }; // entirely after
        // partially overlapping: clamp
        return {
          ...span,
          start: Math.min(span.start, s),
          end: Math.max(span.end - len, s),
        };
      })
      .filter(span => span.start < span.end);
    console.log(`[Document] Deleted "${deleted}" from [${s}, ${e})`);
    return deleted;
  }

  /**
   * Apply a format span to [start, end).
   * Returns the span so the command can cache it for undo.
   */
  applyFormat(start: number, end: number, style: FormatSpan['style']): FormatSpan {
    const span: FormatSpan = { start, end, style };
    this._formatSpans = [...this._formatSpans, span];
    console.log(`[Document] Applied ${style} to [${start}, ${end})`);
    return span;
  }

  /**
   * Remove a specific format span (exact reference equality).
   * Used by FormatCommand.undo().
   */
  removeFormat(span: FormatSpan): void {
    this._formatSpans = this._formatSpans.filter(s => s !== span);
    console.log(`[Document] Removed ${span.style} from [${span.start}, ${span.end})`);
  }

  /** Snapshot of the content for display. */
  toString(): string {
    return this._content;
  }
}

// ─── ConcreteCommand 1: InsertTextCommand ─────────────────────────────────────

/**
 * InsertTextCommand — ConcreteCommand.
 *
 * Inserts a string at a specific position in the document.
 * Undo re-deletes exactly the characters that were inserted.
 */
export class InsertTextCommand implements Command {
  constructor(
    private readonly document: Document,
    private readonly position: number,
    private readonly text: string,
  ) {}

  execute(): void {
    this.document.insert(this.position, this.text);
  }

  undo(): void {
    // Remove the exact characters we inserted
    this.document.delete(this.position, this.position + this.text.length);
  }

  getDescription(): string {
    const preview = this.text.length > 20 ? this.text.slice(0, 20) + '…' : this.text;
    return `Insert "${preview}" at position ${this.position}`;
  }
}

// ─── ConcreteCommand 2: DeleteTextCommand ─────────────────────────────────────

/**
 * DeleteTextCommand — ConcreteCommand.
 *
 * Deletes characters in [start, end) from the document.
 * The deleted text is captured during execute() and restored during undo().
 * This is the "snapshot" approach: the command owns the inverse data.
 */
export class DeleteTextCommand implements Command {
  /** Captured during execute() so undo() can restore it. */
  private deletedText: string = '';

  constructor(
    private readonly document: Document,
    private readonly start: number,
    private readonly end: number,
  ) {}

  execute(): void {
    this.deletedText = this.document.delete(this.start, this.end);
  }

  undo(): void {
    // Re-insert the text we captured at the position we deleted from
    this.document.insert(this.start, this.deletedText);
  }

  getDescription(): string {
    const preview =
      this.deletedText.length > 20
        ? this.deletedText.slice(0, 20) + '…'
        : this.deletedText || `[${this.end - this.start} chars]`;
    return `Delete "${preview}" from [${this.start}, ${this.end})`;
  }
}

// ─── ConcreteCommand 3: FormatCommand ─────────────────────────────────────────

/**
 * FormatCommand — ConcreteCommand.
 *
 * Applies a bold, italic, or underline style to a text range.
 * Undo removes exactly the span that was added — no complex diff needed
 * because the Document stores spans by reference.
 */
export class FormatCommand implements Command {
  /** The span object that execute() added; used as the undo key. */
  private appliedSpan: FormatSpan | null = null;

  constructor(
    private readonly document: Document,
    private readonly start: number,
    private readonly end: number,
    private readonly style: FormatSpan['style'],
  ) {}

  execute(): void {
    this.appliedSpan = this.document.applyFormat(this.start, this.end, this.style);
  }

  undo(): void {
    if (this.appliedSpan) {
      this.document.removeFormat(this.appliedSpan);
    }
  }

  getDescription(): string {
    return `Apply ${this.style} to [${this.start}, ${this.end})`;
  }
}

// ─── MacroCommand (CompositeCommand) ──────────────────────────────────────────

/**
 * MacroCommand — CompositeCommand.
 *
 * A command that is itself a sequence of other commands.
 * Execute runs all sub-commands in order; undo reverses them in reverse order.
 *
 * This is the Composite pattern applied within Command:
 * single commands and macro commands are treated identically by the Invoker.
 */
export class MacroCommand implements Command {
  private readonly commands: Command[];

  constructor(
    private readonly description: string,
    ...commands: Command[]
  ) {
    this.commands = commands;
  }

  execute(): void {
    for (const cmd of this.commands) {
      cmd.execute();
    }
  }

  undo(): void {
    // Undo in reverse order — last applied is first undone
    for (let i = this.commands.length - 1; i >= 0; i--) {
      this.commands[i].undo();
    }
  }

  getDescription(): string {
    return this.description;
  }

  /** Expose sub-commands for testing and logging. */
  getSubCommands(): readonly Command[] {
    return this.commands;
  }
}

// ─── Invoker: DocumentEditor ──────────────────────────────────────────────────

/**
 * DocumentEditor — the Invoker.
 *
 * The Invoker maintains the command history and redo stacks.
 * It knows *nothing* about concrete command types — it only holds references
 * to the Command interface and calls execute() / undo().
 *
 * Pattern key insight: the editor's undo/redo logic is completely decoupled
 * from what any specific command does. Adding a new command type (e.g.,
 * MoveTextCommand) requires zero changes to DocumentEditor.
 */
export class DocumentEditor {
  private readonly history: Command[] = [];
  private readonly redoStack: Command[] = [];

  constructor(private readonly document: Document) {}

  /**
   * Execute a command and push it onto the history stack.
   * Clears the redo stack — once you act after undoing, redo is lost.
   */
  executeCommand(command: Command): void {
    command.execute();
    this.history.push(command);
    // Any new action invalidates the redo branch
    this.redoStack.length = 0;
    console.log(`[Editor] Executed: ${command.getDescription()}`);
  }

  /**
   * Undo the most recent command.
   * Moves the command to the redo stack so it can be re-applied.
   */
  undo(): void {
    const command = this.history.pop();
    if (!command) {
      console.log('[Editor] Nothing to undo');
      return;
    }
    command.undo();
    this.redoStack.push(command);
    console.log(`[Editor] Undid: ${command.getDescription()}`);
  }

  /**
   * Re-apply the most recently undone command.
   */
  redo(): void {
    const command = this.redoStack.pop();
    if (!command) {
      console.log('[Editor] Nothing to redo');
      return;
    }
    command.execute();
    this.history.push(command);
    console.log(`[Editor] Redid: ${command.getDescription()}`);
  }

  /**
   * Return descriptions of all commands in the history (oldest → newest).
   * Useful for showing users the action history panel.
   */
  getHistory(): string[] {
    return this.history.map(cmd => cmd.getDescription());
  }

  /**
   * Return descriptions of commands available to redo (newest → oldest).
   */
  getRedoStack(): string[] {
    return [...this.redoStack].reverse().map(cmd => cmd.getDescription());
  }

  /** Expose the document for reading current state. */
  getDocument(): Document {
    return this.document;
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * FunctionalCommand — Command as a plain object, no class required.
 *
 * In TypeScript, a command is just an object with two functions.
 * Closures capture the state needed for undo — no instance fields needed.
 * This variant is idiomatic for simple, one-off commands.
 */
export interface FunctionalCommand {
  readonly execute: () => void;
  readonly undo: () => void;
  readonly description: string;
}

/**
 * makeInsertCommand — factory that produces a FunctionalCommand for text insertion.
 *
 * The closure captures `position` and `text`, eliminating the need for a class.
 */
export function makeInsertCommand(
  document: Document,
  position: number,
  text: string,
): FunctionalCommand {
  return {
    execute: () => document.insert(position, text),
    undo: () => document.delete(position, position + text.length),
    description: `Insert "${text.slice(0, 20)}" at ${position}`,
  };
}

/**
 * makeDeleteCommand — factory for a functional delete command.
 *
 * The deleted text is captured the first time execute() is called and reused
 * by subsequent undo() calls. Closure state acts as the command's memory.
 */
export function makeDeleteCommand(
  document: Document,
  start: number,
  end: number,
): FunctionalCommand {
  let captured = '';
  return {
    execute: () => {
      captured = document.delete(start, end);
    },
    undo: () => document.insert(start, captured),
    description: `Delete [${start}, ${end})`,
  };
}

/**
 * FunctionalDocumentEditor — an invoker that accepts FunctionalCommand objects.
 *
 * Demonstrates that the undo/redo machinery is completely generic —
 * it works equally well for class-based or functional commands.
 */
export class FunctionalDocumentEditor {
  private readonly history: FunctionalCommand[] = [];
  private readonly redoStack: FunctionalCommand[] = [];

  /** Execute a functional command and track it. */
  execute(command: FunctionalCommand): void {
    command.execute();
    this.history.push(command);
    this.redoStack.length = 0;
  }

  /** Undo the most recent command. */
  undo(): void {
    const command = this.history.pop();
    if (command) {
      command.undo();
      this.redoStack.push(command);
    }
  }

  /** Redo the most recently undone command. */
  redo(): void {
    const command = this.redoStack.pop();
    if (command) {
      command.execute();
      this.history.push(command);
    }
  }

  /** History as description strings. */
  getHistory(): string[] {
    return this.history.map(c => c.description);
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Command Pattern Demo — Collaborative Document Editor');
  console.log('═══════════════════════════════════════════════════════');

  const document = new Document();
  const editor = new DocumentEditor(document);

  // ── OOP Variant ──────────────────────────────────────────────────────────

  console.log('\n── Build the document ──────────────────────────────────');
  editor.executeCommand(new InsertTextCommand(document, 0, 'Hello, world!'));
  editor.executeCommand(new InsertTextCommand(document, 13, ' How are you?'));
  console.log('Content:', document.content);

  console.log('\n── Delete some text ────────────────────────────────────');
  editor.executeCommand(new DeleteTextCommand(document, 7, 12)); // delete "world"
  console.log('Content:', document.content);

  console.log('\n── Apply formatting ─────────────────────────────────────');
  editor.executeCommand(new FormatCommand(document, 0, 5, 'bold')); // bold "Hello"
  editor.executeCommand(new FormatCommand(document, 7, 10, 'italic')); // italic remaining
  console.log('Format spans:', document.formatSpans);

  console.log('\n── MacroCommand: a compound action ─────────────────────');
  const macro = new MacroCommand(
    'Header formatting',
    new InsertTextCommand(document, 0, '# '),
    new FormatCommand(document, 0, 7, 'bold'),
  );
  editor.executeCommand(macro);
  console.log('Content:', document.content);

  console.log('\n── History ──────────────────────────────────────────────');
  console.log('History:', editor.getHistory());

  console.log('\n── Undo × 3 ────────────────────────────────────────────');
  editor.undo(); // undo macro
  editor.undo(); // undo italic
  editor.undo(); // undo bold
  console.log('Content:', document.content);
  console.log('Format spans:', document.formatSpans);

  console.log('\n── Redo × 2 ────────────────────────────────────────────');
  editor.redo(); // redo bold
  editor.redo(); // redo italic
  console.log('Content:', document.content);
  console.log('Redo stack:', editor.getRedoStack());

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant ───────────────────────────────────');
  const doc2 = new Document();
  const fnEditor = new FunctionalDocumentEditor();

  fnEditor.execute(makeInsertCommand(doc2, 0, 'TypeScript'));
  fnEditor.execute(makeInsertCommand(doc2, 10, ' is great'));
  console.log('Content:', doc2.content);

  fnEditor.undo();
  console.log('After undo:', doc2.content);

  fnEditor.redo();
  console.log('After redo:', doc2.content);
  console.log('History:', fnEditor.getHistory());

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: DocumentEditor never changed.');
  console.log('  Each new action type is just a new Command class.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo when executed directly
demo().catch(console.error);
