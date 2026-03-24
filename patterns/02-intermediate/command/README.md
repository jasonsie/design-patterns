# Command

## Design Scenario (設計情境)

> **EN**: Your collaborative document editor needs undo/redo. Every user action (insert text, delete text, format text) must be reversible and can be replayed in sequence for conflict resolution. How do you design the system so adding a new action type never requires changing the undo/redo engine?
> **中文**: 你的協作文件編輯器需要支援復原/重做功能。每一個使用者操作（插入文字、刪除文字、套用格式）必須可逆，並且能夠按順序重播以解決衝突。你如何設計系統，使得新增操作類型不需要修改復原/重做引擎？

---

## [R] Requirements Exploration

### Core Problem

Every document editor has a stable core: accept a user action, apply it, track it, undo it if requested. What varies enormously is *what* each action does. An insert command shifts characters right. A delete command removes a range. A format command adds a style span. If you model these with a `switch` inside the undo engine, the engine grows with every new action type — and any change risks the undo/redo path of all existing actions.

The deeper issue is that "undoable action" is a first-class concept that deserves its own abstraction. The Command pattern achieves this by encapsulating each request as an object. The object carries not just `execute()` but also `undo()` — all the information needed to reverse the effect. The Invoker (editor) holds a stack of these objects and calls undo/redo without knowing what any of them do.

A second insight is composability: a MacroCommand is itself a Command that delegates to a sequence of sub-commands. The editor sees it as a single action. This is the Composite pattern applied within Command, and it means complex compound edits (e.g., "apply heading style" = insert `#` + bold the line) are undone atomically with one stack pop.

### When to Use This Pattern
- You need undoable operations — each action must know how to reverse itself
- You want to parameterize objects with operations (queue, log, schedule commands)
- You need to support macros: sequences of commands treated as a single composite command
- You want to decouple the object that invokes an operation from the object that performs it
- You need a transaction-like system where operations can be committed or rolled back

### When NOT to Use It
- The operation is simple and one-directional — no undo, no queuing, no logging needed
- The domain is purely functional (immutable data + pure functions) — snapshots are simpler than command objects
- Performance is critical and creating a command object per keystroke is measurable overhead
- The set of operations is fixed and tiny — a plain function call is clearer

---

## [A] Architecture

### Classification
- **Category**: Behavioral
- **Scope**: Object
- **Core principle**: Encapsulate a request as an object — decouple the moment of requesting from the moment of execution, and carry inverse information for undo

### Structure

```
┌─────────────────────────────────────┐
│           DocumentEditor            │  ← Invoker
│─────────────────────────────────────│
│ - history: Command[]                │
│ - redoStack: Command[]              │
│─────────────────────────────────────│
│ + executeCommand(cmd: Command): void│
│ + undo(): void                      │
│ + redo(): void                      │
│ + getHistory(): string[]            │
└────────────────┬────────────────────┘
                 │ stores and calls
                 ▼
       ┌──────────────────┐
       │  <<interface>>   │
       │    Command       │
       │──────────────────│
       │ + execute(): void│
       │ + undo(): void   │
       │ + getDesc(): str │
       └────────┬─────────┘
                △ implements
     ┌──────────┼──────────────────┐
     │          │                  │
     ▼          ▼                  ▼
InsertText  DeleteText    FormatCommand
Command     Command
                               ┌───────────────┐
                               │ MacroCommand  │
                               │───────────────│
                               │ cmds: Cmd[]   │  ← Composite
                               └───────────────┘

       ┌──────────────────────────┐
       │         Document         │  ← Receiver
       │──────────────────────────│
       │ + insert(pos, text): void│
       │ + delete(s, e): string   │
       │ + applyFormat(...): Span │
       └──────────────────────────┘
```

### Participants
| Role | Description |
|------|-------------|
| `Command` | Interface: `execute()`, `undo()`, `getDescription()` — the stable abstraction the Invoker depends on |
| `DocumentEditor` | Invoker: maintains history and redo stacks, calls `execute()` and `undo()` generically |
| `Document` | Receiver: knows how to perform insert, delete, format. Commands delegate to it |
| `InsertTextCommand` | ConcreteCommand: inserts text; undo removes the exact characters |
| `DeleteTextCommand` | ConcreteCommand: deletes a range; captures deleted text for undo restoration |
| `FormatCommand` | ConcreteCommand: adds a style span; undo removes the exact span by reference |
| `MacroCommand` | CompositeCommand: delegates to a sequence; undo reverses in reverse order |

### Collaborations

1. Client creates a `ConcreteCommand`, wiring it to its `Receiver` (Document).
2. Client calls `editor.executeCommand(cmd)`.
3. `DocumentEditor` calls `cmd.execute()` and pushes onto history. Redo stack is cleared.
4. `ConcreteCommand.execute()` calls the appropriate method on `Document` (the Receiver).
5. User triggers undo → `editor.undo()` pops from history, calls `cmd.undo()`, pushes onto redo stack.
6. `ConcreteCommand.undo()` calls the inverse operation on `Document`.
7. `MacroCommand` delegates step 4 to its sub-commands in order; step 6 in reverse order.

---

## [D] Data Model

### Core Interfaces (TypeScript)

```typescript
// The Command interface — the contract the Invoker depends on
interface Command {
  execute(): void;
  undo(): void;
  getDescription(): string;
}

// Format spans track styling applied to character ranges
interface FormatSpan {
  readonly start: number;
  readonly end: number;
  readonly style: 'bold' | 'italic' | 'underline';
}

// Functional variant: command as a plain object (no class needed)
interface FunctionalCommand {
  readonly execute: () => void;
  readonly undo: () => void;
  readonly description: string;
}
```

### Type Relationships

- `Command` is the **interface** (the contract): `execute()`, `undo()`, `getDescription()`
- `InsertTextCommand`, `DeleteTextCommand`, `FormatCommand` **implement** `Command`
- `MacroCommand` **implements** `Command` and **composes** a list of `Command` objects (Composite)
- `DocumentEditor` **aggregates** `Command[]` as history and redo stacks — only via the interface type
- `Document` is the **Receiver**: the domain object that concrete commands delegate to
- `FormatSpan` is a **value object**: immutable, carries no behavior

---

## [I] Interface Definition

### Public API

```typescript
// 1. Create the document and editor (Invoker)
const doc = new Document();
const editor = new DocumentEditor(doc);

// 2. Execute commands — each is an object, not a function call
editor.executeCommand(new InsertTextCommand(doc, 0, 'Hello'));
editor.executeCommand(new DeleteTextCommand(doc, 5, 10));
editor.executeCommand(new FormatCommand(doc, 0, 5, 'bold'));

// 3. Undo / redo — editor doesn't know what any command does
editor.undo();
editor.redo();

// 4. Inspect history
console.log(editor.getHistory());   // string[] of descriptions
console.log(editor.getRedoStack()); // string[] of redo-able commands

// 5. Macro: multiple actions as one undoable unit
const macro = new MacroCommand(
  'Apply heading',
  new InsertTextCommand(doc, 0, '# '),
  new FormatCommand(doc, 0, 7, 'bold'),
);
editor.executeCommand(macro); // one entry in history
editor.undo();                // reverses both sub-commands atomically

// 6. Functional variant — no classes required
const fnEditor = new FunctionalDocumentEditor();
fnEditor.execute(makeInsertCommand(doc, 0, 'Hello'));
fnEditor.undo();
fnEditor.redo();
```

### Extension Points

To add a new action type (e.g., `MoveTextCommand`):

```typescript
class MoveTextCommand implements Command {
  private movedText = '';

  constructor(
    private readonly doc: Document,
    private readonly from: number,
    private readonly to: number,
    private readonly length: number,
  ) {}

  execute(): void {
    this.movedText = this.doc.delete(this.from, this.from + this.length);
    this.doc.insert(this.to, this.movedText);
  }

  undo(): void {
    this.doc.delete(this.to, this.to + this.movedText.length);
    this.doc.insert(this.from, this.movedText);
  }

  getDescription(): string {
    return `Move ${this.length} chars from ${this.from} to ${this.to}`;
  }
}

// DocumentEditor is untouched — it accepts any Command implementation
editor.executeCommand(new MoveTextCommand(doc, 0, 10, 5));
```

Zero changes to the Invoker. This is the Open/Closed Principle in action.

---

## [O] Optimizations & Deep Dive

### Consequences (Trade-offs)

From GoF (Command, pp. 233–242):

1. **Command decouples the invoker from the receiver.** The editor never imports `InsertTextCommand`. It only depends on the `Command` interface. Adding a new command type is purely additive.
2. **Commands are first-class objects.** They can be stored, transferred, logged, serialized (for network sync), queued (for batch processing), or scheduled (for deferred execution). A plain function call cannot do this.
3. **Easy to add new commands.** Unlike `if/switch` growth, adding a `MoveTextCommand` is one new class. Open/Closed Principle is structurally enforced.
4. **Support for undo and redo.** The Invoker holds a stack of `Command` objects and calls `undo()` on them in reverse. No knowledge of what each command does is needed. This is the most powerful consequence: generic undo/redo for free.
5. **Support for transactions.** A set of commands can be treated as an atomic unit. If any command fails, previously executed commands in the set can be rolled back. MacroCommand with error handling achieves this.
6. **Increased number of classes.** Every action becomes a class. In a large editor, this can be dozens of command types. Mitigation: functional variant (plain objects with closures) reduces boilerplate for simple cases.
7. **Command state management.** Each command must store enough state to perform undo. This snapshot approach (capturing deleted text, storing span references) is memory-intensive for long histories. Mitigation: limit history depth; compress old entries.

### TypeScript-Specific Considerations

- **Functional commands**: In TypeScript, a `Command` is trivially expressed as `{ execute: () => void; undo: () => void }`. Closures capture position and text — no class boilerplate. Use this for simple, one-off commands.
- **Generics**: You can parameterize `Command<T>` where `T` is the result type of `execute()`. Useful when commands produce values (e.g., search-and-replace returning match positions).
- **Readonly closures**: The functional variant naturally enforces immutability — the closure captures `const` variables; there are no mutable instance fields.
- **Serialization**: Persist the history as JSON for cross-session undo. Requires that each command is serializable — store only primitive state (positions, strings), not object references.

### Real-World Usage in the Wild

- **VS Code's undo system**: Every edit is a `Command` object pushed to a `UndoRedoService`. The text editor's core never knows what a command does — it only calls `undo()` and `redo()`. Extensions contribute new command types without touching the undo engine.
- **Redux (JavaScript)**: Every state change is an action (command) dispatched to the store. The reducer is the Receiver. Time-travel debugging replays the action log — a direct application of the Command pattern's "log and replay" consequence.
- **SQL transactions**: Each DML statement (`INSERT`, `UPDATE`, `DELETE`) is a command. `ROLLBACK` is `undo()`. The DBMS's transaction manager is the Invoker — it never knows what each statement does internally.
- **Git commits**: Each commit is a Command with an implicit `undo()` available via `git revert`. The history is the command stack. `git rebase -i` is macro editing.
- **UI button/menu actions**: Toolbars bind buttons to Command objects (`new BoldCommand(editor)`). The toolbar is the Invoker — it calls `execute()` on click. Keyboard shortcuts bind to the same command objects. Menus, toolbars, and shortcuts share one implementation.

### Related Patterns
| Pattern | Relationship | Notes |
|---------|-------------|-------|
| Composite | Applied within Command | MacroCommand *is* a Composite: a command that contains other commands. Single commands and macros are interchangeable via the Command interface. |
| Memento | Complement | Command uses Memento to store state needed for undo. The Memento holds a snapshot of the Receiver's state; Command triggers save and restore. |
| Chain of Responsibility | Similar structure | Both decouple sender from handler. CoR passes the request along a chain until handled; Command encapsulates the request in an object for later execution. |
| Strategy | Similar superficially | Both encapsulate behavior. Strategy encapsulates *algorithms* that are interchangeable in a context. Command encapsulates *requests* that can be queued, logged, and undone. |
| Prototype | Creation complement | Commands can be prototyped (cloned) to create template commands configured at startup and cloned per invocation — avoids re-instantiation cost. |

### Key Design Insights

1. **The command owns its undo data.** `DeleteTextCommand` captures the deleted text during `execute()` and uses it in `undo()`. This snapshot approach is clean: the command is self-contained. The alternative (storing full document snapshots) is simpler but memory-intensive.
2. **MacroCommand demonstrates that Command + Composite eliminates the "compound action" special case.** The editor does not have a `executeCompoundAction()` method — it only has `executeCommand()`. Macros are just commands.
3. **Clearing the redo stack on new action is non-negotiable.** When the user types after undoing, the future branch they undid from is gone. If you keep it, redo produces inconsistent state. The redo stack must be cleared on every new `executeCommand()` call.
4. **Common mistake — making the Invoker the Receiver.** The editor should not contain insert/delete logic. That logic belongs in `Document` (the Receiver). Commands are thin wires between the Invoker and Receiver — they translate "what" into "how" by calling Receiver methods.
