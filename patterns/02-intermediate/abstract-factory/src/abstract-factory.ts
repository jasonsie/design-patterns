/**
 * Abstract Factory Pattern — Cross-Platform UI Toolkit
 *
 * Intent (GoF): Provide an interface for creating families of related or
 * dependent objects without specifying their concrete classes.
 *
 * Participants:
 *   - UIComponentFactory  : the AbstractFactory interface
 *   - MacOSUIFactory,
 *     WindowsUIFactory,
 *     LinuxUIFactory      : ConcreteFactory classes
 *   - Button, TextField,
 *     Dialog              : AbstractProduct interfaces
 *   - MacOSButton,
 *     MacOSTextField,
 *     MacOSDialog, etc.   : ConcreteProduct classes (one set per OS family)
 *   - Application         : Client that depends only on factory and product interfaces
 */

// ─── OS discriminant ──────────────────────────────────────────────────────────

/** Discriminant used on every product so callers can identify the family. */
export type OS = 'macos' | 'windows' | 'linux';

// ─── AbstractProduct interfaces ───────────────────────────────────────────────

/**
 * Button — AbstractProduct.
 *
 * The stable interface the Application uses. Each OS family provides its own
 * concrete implementation, but the Application never imports those classes.
 */
export interface Button {
  /** Which OS family this button belongs to — useful for assertions in tests. */
  readonly os: OS;

  /**
   * Render the button to a string representation.
   * Real implementations would produce platform-native drawing calls.
   */
  render(): string;

  /** Trigger the button's primary action. Returns a description of what happened. */
  onClick(): string;
}

/**
 * TextField — AbstractProduct.
 *
 * A single-line text input widget. Each OS family styles and behaves differently
 * (e.g., macOS uses NSTextField, Windows uses an Edit control, Linux uses GtkEntry).
 */
export interface TextField {
  readonly os: OS;

  /** Render the text field, showing its current value. */
  render(): string;

  /** Simulate user typing — updates internal value. */
  onInput(value: string): void;

  /** Return the current text content. */
  getValue(): string;
}

/**
 * Dialog — AbstractProduct.
 *
 * A modal overlay. macOS, Windows, and Linux each have distinct visual languages
 * for dialogs (sheet vs. popup vs. GTK dialog).
 */
export interface Dialog {
  readonly os: OS;

  /** Render the dialog chrome (title bar, close button, etc.). */
  render(): string;

  /** Open the dialog with a title and body message. */
  open(title: string, message: string): void;

  /** Close the dialog and clear its state. */
  close(): void;

  /** Whether the dialog is currently visible. */
  isOpen(): boolean;
}

// ─── AbstractFactory interface ────────────────────────────────────────────────

/**
 * UIComponentFactory — the AbstractFactory.
 *
 * Declares one creation method per product in the family.
 * The Application calls these methods to get products — it never calls `new`
 * on a concrete product class. This is the only interface the Application imports.
 *
 * Adding a new product type (e.g., `createMenu()`) requires updating this interface
 * AND all three ConcreteFactories — that is the known cost of Abstract Factory.
 */
export interface UIComponentFactory {
  /** Which OS family this factory produces. */
  readonly targetOS: OS;

  /** Create a platform-native button. */
  createButton(): Button;

  /** Create a platform-native text field. */
  createTextField(): TextField;

  /** Create a platform-native dialog. */
  createDialog(): Dialog;
}

// ─── ConcreteProducts: macOS family ──────────────────────────────────────────

/**
 * MacOSButton — ConcreteProduct.
 *
 * Simulates an NSButton-style rounded rect button with Apple's Human Interface
 * Guidelines visual language. Only referenced by MacOSUIFactory.
 */
export class MacOSButton implements Button {
  readonly os: OS = 'macos';

  render(): string {
    return '[ ● macOS Button ]';
  }

  onClick(): string {
    const msg = '[macOS] NSButton clicked — spring animation triggered';
    console.log(msg);
    return msg;
  }
}

/**
 * MacOSTextField — ConcreteProduct.
 *
 * Simulates NSTextField with rounded corners and a clear-field button.
 */
export class MacOSTextField implements TextField {
  readonly os: OS = 'macos';
  private value = '';

  render(): string {
    return `╭─ macOS TextField ─────────╮\n│ ${this.value.padEnd(25)} │\n╰───────────────────────────╯`;
  }

  onInput(value: string): void {
    this.value = value;
    console.log(`[macOS] NSTextField value updated: "${this.value}"`);
  }

  getValue(): string {
    return this.value;
  }
}

/**
 * MacOSDialog — ConcreteProduct.
 *
 * Simulates an NSAlert-style sheet that slides down from the title bar — the
 * macOS convention for document-modal dialogs.
 */
export class MacOSDialog implements Dialog {
  readonly os: OS = 'macos';
  private open_ = false;
  private title_ = '';
  private message_ = '';

  render(): string {
    if (!this.open_) return '[macOS Dialog: closed]';
    return `┌── macOS Sheet ──────────────────┐\n│  ${this.title_.padEnd(30)} │\n│  ${this.message_.padEnd(30)} │\n│              [ OK ]             │\n└─────────────────────────────────┘`;
  }

  open(title: string, message: string): void {
    this.title_ = title;
    this.message_ = message;
    this.open_ = true;
    console.log(`[macOS] NSAlert sheet opened: "${title}"`);
  }

  close(): void {
    this.open_ = false;
    this.title_ = '';
    this.message_ = '';
    console.log('[macOS] NSAlert sheet dismissed');
  }

  isOpen(): boolean {
    return this.open_;
  }
}

// ─── ConcreteProducts: Windows family ────────────────────────────────────────

/**
 * WindowsButton — ConcreteProduct.
 *
 * Simulates a Fluent Design System button (WinUI 3 style) with an acrylic
 * background reveal effect.
 */
export class WindowsButton implements Button {
  readonly os: OS = 'windows';

  render(): string {
    return '[ ▷ Windows Button ]';
  }

  onClick(): string {
    const msg = '[Windows] Button clicked — Fluent reveal effect triggered';
    console.log(msg);
    return msg;
  }
}

/**
 * WindowsTextField — ConcreteProduct.
 *
 * Simulates a WinUI TextBox with an underline focus indicator (Material-ish).
 */
export class WindowsTextField implements TextField {
  readonly os: OS = 'windows';
  private value = '';

  render(): string {
    return `Windows TextBox: [${this.value.padEnd(24)}]\n${'─'.repeat(32)}`;
  }

  onInput(value: string): void {
    this.value = value;
    console.log(`[Windows] TextBox value updated: "${this.value}"`);
  }

  getValue(): string {
    return this.value;
  }
}

/**
 * WindowsDialog — ConcreteProduct.
 *
 * Simulates a classic Win32 MessageBox with OK/Cancel — centered on screen.
 */
export class WindowsDialog implements Dialog {
  readonly os: OS = 'windows';
  private open_ = false;
  private title_ = '';
  private message_ = '';

  render(): string {
    if (!this.open_) return '[Windows Dialog: closed]';
    return `╔══ ${this.title_.padEnd(28)} ══╗\n║  ${this.message_.padEnd(30)} ║\n║          [ OK ] [ Cancel ]    ║\n╚═══════════════════════════════╝`;
  }

  open(title: string, message: string): void {
    this.title_ = title;
    this.message_ = message;
    this.open_ = true;
    console.log(`[Windows] MessageBox opened: "${title}"`);
  }

  close(): void {
    this.open_ = false;
    this.title_ = '';
    this.message_ = '';
    console.log('[Windows] MessageBox closed');
  }

  isOpen(): boolean {
    return this.open_;
  }
}

// ─── ConcreteProducts: Linux family ──────────────────────────────────────────

/**
 * LinuxButton — ConcreteProduct.
 *
 * Simulates a GtkButton with the Adwaita (GNOME) theme — flat with a subtle
 * border on hover.
 */
export class LinuxButton implements Button {
  readonly os: OS = 'linux';

  render(): string {
    return '[ + Linux (GTK) Button + ]';
  }

  onClick(): string {
    const msg = '[Linux] GtkButton::clicked signal emitted';
    console.log(msg);
    return msg;
  }
}

/**
 * LinuxTextField — ConcreteProduct.
 *
 * Simulates a GtkEntry widget with GNOME's underline-focused style.
 */
export class LinuxTextField implements TextField {
  readonly os: OS = 'linux';
  private value = '';

  render(): string {
    return `GtkEntry: |${this.value.padEnd(22)}|\n${'~'.repeat(32)}`;
  }

  onInput(value: string): void {
    this.value = value;
    console.log(`[Linux] GtkEntry value updated: "${this.value}"`);
  }

  getValue(): string {
    return this.value;
  }
}

/**
 * LinuxDialog — ConcreteProduct.
 *
 * Simulates a GtkDialog (GtkMessageDialog) with Adwaita styling.
 */
export class LinuxDialog implements Dialog {
  readonly os: OS = 'linux';
  private open_ = false;
  private title_ = '';
  private message_ = '';

  render(): string {
    if (!this.open_) return '[Linux Dialog: closed]';
    return `+── GtkDialog: ${this.title_.padEnd(18)} ──+\n|  ${this.message_.padEnd(30)} |\n|        [ _OK ]  [ _Cancel ]   |\n+───────────────────────────────+`;
  }

  open(title: string, message: string): void {
    this.title_ = title;
    this.message_ = message;
    this.open_ = true;
    console.log(`[Linux] GtkDialog opened: "${title}"`);
  }

  close(): void {
    this.open_ = false;
    this.title_ = '';
    this.message_ = '';
    console.log('[Linux] GtkDialog destroyed');
  }

  isOpen(): boolean {
    return this.open_;
  }
}

// ─── ConcreteFactories ────────────────────────────────────────────────────────

/**
 * MacOSUIFactory — ConcreteFactory.
 *
 * Produces only macOS-family products. The Application injects this factory
 * when running on macOS. The factory guarantees product family consistency —
 * you will never get a Windows button from a macOS factory.
 */
export class MacOSUIFactory implements UIComponentFactory {
  readonly targetOS: OS = 'macos';

  /** @returns MacOSButton — an NSButton-styled widget */
  createButton(): Button {
    return new MacOSButton();
  }

  /** @returns MacOSTextField — an NSTextField-styled widget */
  createTextField(): TextField {
    return new MacOSTextField();
  }

  /** @returns MacOSDialog — an NSAlert sheet */
  createDialog(): Dialog {
    return new MacOSDialog();
  }
}

/**
 * WindowsUIFactory — ConcreteFactory.
 *
 * Produces only Windows/Fluent Design products. Injected when running on Windows.
 */
export class WindowsUIFactory implements UIComponentFactory {
  readonly targetOS: OS = 'windows';

  createButton(): Button {
    return new WindowsButton();
  }

  createTextField(): TextField {
    return new WindowsTextField();
  }

  createDialog(): Dialog {
    return new WindowsDialog();
  }
}

/**
 * LinuxUIFactory — ConcreteFactory.
 *
 * Produces only GTK/Adwaita products. Injected when running on Linux.
 */
export class LinuxUIFactory implements UIComponentFactory {
  readonly targetOS: OS = 'linux';

  createButton(): Button {
    return new LinuxButton();
  }

  createTextField(): TextField {
    return new LinuxTextField();
  }

  createDialog(): Dialog {
    return new LinuxDialog();
  }
}

// ─── Client ───────────────────────────────────────────────────────────────────

/**
 * Application — the Client.
 *
 * Depends only on `UIComponentFactory`, `Button`, `TextField`, and `Dialog`.
 * It imports zero concrete product or factory classes. The entire OS-specific
 * wiring happens at construction time via factory injection.
 *
 * This is the key insight: the Application code is identical for all three OS
 * families. Switching from macOS to Windows is a single line change at the
 * composition root (where the factory is created and injected).
 */
export class Application {
  private button: Button;
  private textField: TextField;
  private dialog: Dialog;

  /**
   * @param factory — injected at startup; determines the entire product family.
   * The Application never calls `new MacOSButton()` or any concrete class.
   */
  constructor(private readonly factory: UIComponentFactory) {
    // Products are created via factory methods — the concrete class is opaque.
    this.button = this.factory.createButton();
    this.textField = this.factory.createTextField();
    this.dialog = this.factory.createDialog();
  }

  /** Which OS this application was configured for. */
  getTargetOS(): OS {
    return this.factory.targetOS;
  }

  /**
   * Build the UI — renders all widgets to the console.
   * Identical code path regardless of which factory was injected.
   */
  buildUI(): void {
    console.log(`\n[App] Building UI for ${this.factory.targetOS.toUpperCase()}`);
    console.log('[App] Button:');
    console.log('  ' + this.button.render());
    console.log('[App] TextField:');
    this.textField.render().split('\n').forEach(l => console.log('  ' + l));
    console.log('[App] Dialog (closed state):');
    console.log('  ' + this.dialog.render());
  }

  /**
   * Simulate the user clicking the submit button — triggers button action,
   * opens a confirmation dialog, then closes it.
   */
  submitForm(username: string): void {
    console.log(`\n[App] User types "${username}" into the text field`);
    this.textField.onInput(username);

    console.log('\n[App] User clicks submit button');
    this.button.onClick();

    console.log('\n[App] Opening confirmation dialog');
    this.dialog.open('Form Submitted', `Welcome, ${this.textField.getValue()}!`);
    this.dialog.render().split('\n').forEach(l => console.log('  ' + l));

    console.log('\n[App] User acknowledges — dialog closes');
    this.dialog.close();
  }

  /** Direct access for tests and examples. */
  getButton(): Button { return this.button; }
  getTextField(): TextField { return this.textField; }
  getDialog(): Dialog { return this.dialog; }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Abstract Factory — in TypeScript, a factory can be a plain object
 * literal that satisfies the UIComponentFactory interface.
 *
 * This is idiomatic when the factory has no internal state — the creation
 * methods are thin wrappers around `new ConcreteProduct()`. Classes add nothing
 * beyond the interface conformance check.
 *
 * Use this form when you want to compose factories from pieces at runtime
 * (e.g., a hybrid factory that mixes macOS buttons with a custom dialog).
 */
export function createUIFactory(os: OS): UIComponentFactory {
  switch (os) {
    case 'macos':
      return {
        targetOS: 'macos',
        createButton: () => new MacOSButton(),
        createTextField: () => new MacOSTextField(),
        createDialog: () => new MacOSDialog(),
      };
    case 'windows':
      return {
        targetOS: 'windows',
        createButton: () => new WindowsButton(),
        createTextField: () => new WindowsTextField(),
        createDialog: () => new WindowsDialog(),
      };
    case 'linux':
      return {
        targetOS: 'linux',
        createButton: () => new LinuxButton(),
        createTextField: () => new LinuxTextField(),
        createDialog: () => new LinuxDialog(),
      };
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Abstract Factory Pattern Demo — Cross-Platform UI');
  console.log('═══════════════════════════════════════════════════════');

  // ── OOP Variant ──────────────────────────────────────────────────────────

  console.log('\n── OOP Variant: class-based factories ──────────────────');

  const factories: UIComponentFactory[] = [
    new MacOSUIFactory(),
    new WindowsUIFactory(),
    new LinuxUIFactory(),
  ];

  for (const factory of factories) {
    const app = new Application(factory);
    app.buildUI();
    app.submitForm('Ada Lovelace');
    console.log('\n' + '─'.repeat(55));
  }

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant: factory function ────────────────');

  for (const os of ['macos', 'windows', 'linux'] as OS[]) {
    const factory = createUIFactory(os);
    const app = new Application(factory);
    console.log(`\n[Functional] OS = ${os}`);
    app.buildUI();
    console.log('─'.repeat(55));
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: Application.buildUI() and');
  console.log('  Application.submitForm() never mention macOS, Windows,');
  console.log('  or Linux. The factory IS the platform configuration.');
  console.log('═══════════════════════════════════════════════════════');
}

// Run the demo only when executed directly (not when imported by vitest or other modules)
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const isMain = process.argv[1] === __filename ||
  // tsx resolves to the .ts file, not the compiled .js
  process.argv[1]?.endsWith('abstract-factory.ts');

if (isMain) {
  demo().catch(console.error);
}
