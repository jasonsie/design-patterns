/**
 * types/index.ts
 *
 * All domain interfaces and types for the cross-platform UI example.
 * Zero implementation logic — pure contracts only.
 */

// ─── OS family discriminant ───────────────────────────────────────────────────

/** The three supported platform families. Each maps to one ConcreteFactory. */
export type OS = 'macos' | 'windows' | 'linux';

// ─── AbstractProduct interfaces ───────────────────────────────────────────────

/**
 * Button — AbstractProduct.
 *
 * The stable interface used by all client code. Each OS family provides its
 * own concrete implementation; no client code ever imports those classes.
 */
export interface Button {
  /** Which OS family this button belongs to. Used in tests to assert consistency. */
  readonly os: OS;

  /** Render the button to a displayable string. */
  render(): string;

  /** Trigger the button's primary action. Returns a description of what occurred. */
  onClick(): string;
}

/**
 * TextField — AbstractProduct.
 *
 * Single-line text input widget. Styled differently per OS
 * (NSTextField on macOS, TextBox on Windows, GtkEntry on Linux).
 */
export interface TextField {
  readonly os: OS;

  /** Render the widget, reflecting its current value. */
  render(): string;

  /** Simulate user typing — updates the internal value. */
  onInput(value: string): void;

  /** Return the current text content. */
  getValue(): string;
}

/**
 * Dialog — AbstractProduct.
 *
 * Modal overlay. macOS uses sheets, Windows uses MessageBox, Linux uses GtkDialog.
 */
export interface Dialog {
  readonly os: OS;

  /** Render the dialog chrome (title bar, close button, body, actions). */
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
 * Declares one creation method per product in the family. This is the ONLY
 * interface that client code (services, components) imports. The concrete
 * implementations (MacOSUIFactory, etc.) are wired up in the entry point.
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
