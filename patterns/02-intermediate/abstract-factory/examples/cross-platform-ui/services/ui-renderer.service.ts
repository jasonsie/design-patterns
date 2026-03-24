/**
 * services/ui-renderer.service.ts
 *
 * UIRendererService — the Client in Abstract Factory terms.
 *
 * This service orchestrates the entire UI rendering and form submission workflow.
 * It depends ONLY on the UIComponentFactory and AbstractProduct interfaces from types/.
 * It never imports MacOSUIFactory, WindowsUIFactory, LinuxUIFactory, or any
 * concrete product class. The factory is injected at construction time.
 *
 * Key pattern property: this file is IDENTICAL for all three OS families.
 * Switching platforms means passing a different factory — zero changes here.
 */

import type { UIComponentFactory, Button, TextField, Dialog } from '../types/index.js';

export class UIRendererService {
  private readonly button: Button;
  private readonly textField: TextField;
  private readonly dialog: Dialog;

  /**
   * @param factory — injected at the composition root; determines the entire
   * product family. This is the only place the factory is referenced.
   */
  constructor(private readonly factory: UIComponentFactory) {
    // Products are obtained through factory methods — concrete classes are opaque.
    this.button = factory.createButton();
    this.textField = factory.createTextField();
    this.dialog = factory.createDialog();
  }

  /** Which OS family this service was configured for. */
  getTargetOS(): string {
    return this.factory.targetOS;
  }

  /**
   * Build the UI — renders all widgets.
   * Code path is identical regardless of the injected factory.
   */
  buildUI(): void {
    console.log(`\n[UIRenderer] Building UI for ${this.factory.targetOS.toUpperCase()}`);
    console.log('[UIRenderer] Button:');
    console.log('  ' + this.button.render());
    console.log('[UIRenderer] TextField:');
    this.textField.render().split('\n').forEach(line => console.log('  ' + line));
    console.log('[UIRenderer] Dialog (closed):');
    console.log('  ' + this.dialog.render());
  }

  /**
   * Simulate a user filling in the text field, clicking submit,
   * acknowledging the confirmation dialog, then dismissing it.
   */
  submitForm(username: string): void {
    console.log(`\n[UIRenderer] User types "${username}"`);
    this.textField.onInput(username);

    console.log('\n[UIRenderer] User clicks submit');
    this.button.onClick();

    console.log('\n[UIRenderer] Opening confirmation dialog');
    this.dialog.open('Form Submitted', `Welcome, ${this.textField.getValue()}!`);
    this.dialog.render().split('\n').forEach(line => console.log('  ' + line));

    console.log('\n[UIRenderer] User dismisses dialog');
    this.dialog.close();
  }

  // ── Direct accessors for utils and tests ──────────────────────────────────

  getButton(): Button       { return this.button; }
  getTextField(): TextField { return this.textField; }
  getDialog(): Dialog       { return this.dialog; }
}
