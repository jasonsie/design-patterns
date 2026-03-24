// Concrete Factory: MacOSUIFactory — produces the macOS (NSKit-style) product family.
// Every product returned by this factory has os === 'macos'.
// Client code never imports this file directly — it is injected at the composition root.

import type { UIComponentFactory, Button, TextField, Dialog, OS } from '../types/index.js';

// ─── macOS concrete products ──────────────────────────────────────────────────

class MacOSButton implements Button {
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

class MacOSTextField implements TextField {
  readonly os: OS = 'macos';
  private value = '';

  render(): string {
    return [
      '╭─ macOS TextField ─────────╮',
      `│ ${this.value.padEnd(25)} │`,
      '╰───────────────────────────╯',
    ].join('\n');
  }

  onInput(value: string): void {
    this.value = value;
    console.log(`[macOS] NSTextField value updated: "${this.value}"`);
  }

  getValue(): string {
    return this.value;
  }
}

class MacOSDialog implements Dialog {
  readonly os: OS = 'macos';
  private open_ = false;
  private title_ = '';
  private message_ = '';

  render(): string {
    if (!this.open_) return '[macOS Dialog: closed]';
    return [
      '┌── macOS Sheet ──────────────────┐',
      `│  ${this.title_.padEnd(30)} │`,
      `│  ${this.message_.padEnd(30)} │`,
      '│              [ OK ]             │',
      '└─────────────────────────────────┘',
    ].join('\n');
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

// ─── Factory ──────────────────────────────────────────────────────────────────

export class MacOSUIFactory implements UIComponentFactory {
  readonly targetOS: OS = 'macos';

  createButton(): Button {
    return new MacOSButton();
  }

  createTextField(): TextField {
    return new MacOSTextField();
  }

  createDialog(): Dialog {
    return new MacOSDialog();
  }
}
