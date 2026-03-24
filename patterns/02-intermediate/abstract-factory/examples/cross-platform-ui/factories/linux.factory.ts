// Concrete Factory: LinuxUIFactory — produces the Linux (GTK/Adwaita) product family.
// Every product returned by this factory has os === 'linux'.
// Client code never imports this file directly — it is injected at the composition root.

import type { UIComponentFactory, Button, TextField, Dialog, OS } from '../types/index.js';

// ─── Linux concrete products ──────────────────────────────────────────────────

class LinuxButton implements Button {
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

class LinuxTextField implements TextField {
  readonly os: OS = 'linux';
  private value = '';

  render(): string {
    return [
      `GtkEntry: |${this.value.padEnd(22)}|`,
      '~'.repeat(32),
    ].join('\n');
  }

  onInput(value: string): void {
    this.value = value;
    console.log(`[Linux] GtkEntry value updated: "${this.value}"`);
  }

  getValue(): string {
    return this.value;
  }
}

class LinuxDialog implements Dialog {
  readonly os: OS = 'linux';
  private open_ = false;
  private title_ = '';
  private message_ = '';

  render(): string {
    if (!this.open_) return '[Linux Dialog: closed]';
    return [
      `+── GtkDialog: ${this.title_.padEnd(18)} ──+`,
      `|  ${this.message_.padEnd(30)} |`,
      '|        [ _OK ]  [ _Cancel ]   |',
      '+───────────────────────────────+',
    ].join('\n');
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

// ─── Factory ──────────────────────────────────────────────────────────────────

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
