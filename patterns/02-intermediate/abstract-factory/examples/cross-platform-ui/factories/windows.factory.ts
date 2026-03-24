// Concrete Factory: WindowsUIFactory — produces the Windows (Fluent Design) product family.
// Every product returned by this factory has os === 'windows'.
// Client code never imports this file directly — it is injected at the composition root.

import type { UIComponentFactory, Button, TextField, Dialog, OS } from '../types/index.js';

// ─── Windows concrete products ────────────────────────────────────────────────

class WindowsButton implements Button {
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

class WindowsTextField implements TextField {
  readonly os: OS = 'windows';
  private value = '';

  render(): string {
    return [
      `Windows TextBox: [${this.value.padEnd(24)}]`,
      '─'.repeat(32),
    ].join('\n');
  }

  onInput(value: string): void {
    this.value = value;
    console.log(`[Windows] TextBox value updated: "${this.value}"`);
  }

  getValue(): string {
    return this.value;
  }
}

class WindowsDialog implements Dialog {
  readonly os: OS = 'windows';
  private open_ = false;
  private title_ = '';
  private message_ = '';

  render(): string {
    if (!this.open_) return '[Windows Dialog: closed]';
    return [
      `╔══ ${this.title_.padEnd(28)} ══╗`,
      `║  ${this.message_.padEnd(30)} ║`,
      '║          [ OK ] [ Cancel ]    ║',
      '╚═══════════════════════════════╝',
    ].join('\n');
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

// ─── Factory ──────────────────────────────────────────────────────────────────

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
