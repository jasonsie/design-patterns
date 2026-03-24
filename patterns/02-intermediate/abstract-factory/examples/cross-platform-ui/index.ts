/**
 * Abstract Factory Pattern — Cross-Platform UI Toolkit
 * Entry point / demo runner
 *
 * Run:
 *   npx tsx patterns/abstract-factory/examples/cross-platform-ui/index.ts
 *
 * Set TARGET_OS=windows or TARGET_OS=linux to change the auto-detected platform:
 *   TARGET_OS=windows npx tsx patterns/abstract-factory/examples/cross-platform-ui/index.ts
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE PROBLEM (without Abstract Factory):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   function buildRegistrationForm(os: string) {
 *     let button, textField, dialog;
 *     if (os === 'macos') {
 *       button    = new MacOSButton();
 *       textField = new MacOSTextField();
 *       dialog    = new MacOSDialog();
 *     } else if (os === 'windows') {
 *       button    = new WindowsButton();
 *       textField = new WindowsTextField();
 *       dialog    = new WindowsDialog();
 *     }
 *     // Accidentally possible: button = MacOSButton, dialog = WindowsDialog — incoherent.
 *   }
 *
 * Problems:
 *   1. Form-building logic tangled with platform detection
 *   2. Mixing families is a runtime bug, not a compile-time error
 *   3. Adding a new OS requires touching every function that creates UI widgets
 *   4. Testing is hard — no seam to inject test doubles
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SOLUTION (Abstract Factory):
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * The composition root detects the OS once and creates the right factory.
 * All downstream code (UIRendererService) only sees UIComponentFactory + product
 * interfaces. Cross-family mixing is structurally impossible.
 *
 * Composition root — the ONE file in the entire application where concrete
 * factory class names appear. Everything downstream is injected via interface.
 */

import type { UIComponentFactory, OS, Button, TextField, Dialog } from './types/index.js';
import { MacOSUIFactory, WindowsUIFactory, LinuxUIFactory } from './factories/index.js';
import { UIRendererService } from './services/index.js';
import { detectOS, printSeparator, osLabel, assertFamilyConsistency } from './utils/index.js';

// ─── Composition helpers ──────────────────────────────────────────────────────

/**
 * Map an OS to its ConcreteFactory class.
 * This switch is the ONLY place in the example where concrete class names appear.
 * UIRendererService and all other modules are fully insulated from this choice.
 */
function buildFactory(os: OS): UIComponentFactory {
  switch (os) {
    case 'macos':   return new MacOSUIFactory();
    case 'windows': return new WindowsUIFactory();
    case 'linux':   return new LinuxUIFactory();
  }
}

// ─── Main demo runner ─────────────────────────────────────────────────────────

function main(): void {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Abstract Factory Pattern — Cross-Platform UI Toolkit Demo');
  console.log('═══════════════════════════════════════════════════════════════');

  // ── Scene 1: Automatic OS detection ───────────────────────────────────────

  printSeparator('Scene 1: Automatic platform detection — one composition root, all platforms');

  const detectedOS = detectOS();
  console.log(`\n  Detected OS: ${detectedOS.toUpperCase()}`);
  console.log('  Creating factory at the composition root (the ONLY place concrete classes appear)...\n');

  const autoFactory = buildFactory(detectedOS);
  const autoService = new UIRendererService(autoFactory);
  autoService.buildUI();
  autoService.submitForm('Linus Torvalds');

  // ── Scene 2: All three platforms, same UIRendererService code ─────────────

  printSeparator('Scene 2: All three platforms — identical UIRendererService code, different factories');

  const platforms: Array<{ label: string; factory: UIComponentFactory }> = [
    { label: osLabel('macos'),   factory: new MacOSUIFactory() },
    { label: osLabel('windows'), factory: new WindowsUIFactory() },
    { label: osLabel('linux'),   factory: new LinuxUIFactory() },
  ];

  for (const { label, factory } of platforms) {
    console.log(`\n  Platform: ${label}`);

    // These 3 lines are IDENTICAL for every platform — UIRendererService never branches
    const service = new UIRendererService(factory);
    service.buildUI();
    service.submitForm('Margaret Hamilton');
  }

  console.log(`
  Observation: The loop above never mentions MacOSButton, WindowsButton,
  or LinuxButton. UIRendererService only calls factory.createButton().
  The factory decides which concrete class to instantiate.
  Cross-family mixing is impossible.
  `);

  // ── Scene 3: Family consistency guarantee ─────────────────────────────────

  printSeparator('Scene 3: Family consistency — every product from a factory shares the same OS');

  for (const os of ['macos', 'windows', 'linux'] as OS[]) {
    const factory = buildFactory(os);
    console.log('  ' + assertFamilyConsistency(factory));
  }

  console.log(`
  A factory can never produce a MacOS button alongside a Windows dialog.
  The type system + factory encapsulation make cross-family mixing structurally impossible.
  `);

  // ── Scene 4: Runtime factory swap (atomic OS/theme switch) ────────────────

  printSeparator('Scene 4: Runtime factory swap — simulating a live OS/theme change');

  console.log('\n  User starts on macOS:');
  let currentFactory: UIComponentFactory = new MacOSUIFactory();
  let service = new UIRendererService(currentFactory);
  service.buildUI();
  console.log(`  All widgets are from: ${service.getButton().os}`);

  console.log('\n  User switches to Windows (cross-compiling / VM handoff):');
  currentFactory = new WindowsUIFactory();
  service = new UIRendererService(currentFactory);   // swap the entire family atomically
  service.buildUI();
  console.log(`  All widgets are from: ${service.getButton().os}`);

  console.log('\n  All widgets changed atomically — no partial mixed state possible.\n');

  // ── Scene 5: Open/Closed — adding a new platform (Android) ───────────────

  printSeparator('Scene 5: Open/Closed Principle — new platform (Android) without editing UIRendererService');

  /**
   * To add Android support:
   *   1. Implement AndroidButton, AndroidTextField, AndroidDialog (3 new classes)
   *   2. Implement AndroidUIFactory
   *   3. Pass new AndroidUIFactory() at the composition root
   *   4. Zero lines change in UIRendererService
   *
   * We demonstrate with a lightweight inline implementation:
   */
  class AndroidButton implements Button {
    readonly os: OS = 'linux'; // Android is Linux-based
    render(): string { return '[ Material Button (Android) ]'; }
    onClick(): string {
      const msg = '[Android] MaterialButton ripple effect triggered';
      console.log(msg);
      return msg;
    }
  }

  class AndroidTextField implements TextField {
    readonly os: OS = 'linux';
    private value = '';
    render(): string {
      return [
        `Material TextInput: [${this.value.padEnd(22)}]`,
        '━'.repeat(32),
      ].join('\n');
    }
    onInput(value: string): void {
      this.value = value;
      console.log(`[Android] TextInput value updated: "${this.value}"`);
    }
    getValue(): string { return this.value; }
  }

  class AndroidDialog implements Dialog {
    readonly os: OS = 'linux';
    private open_ = false;
    private title_ = '';
    private message_ = '';
    render(): string {
      if (!this.open_) return '[Android Dialog: dismissed]';
      return [
        '╔══ Material Dialog ════════════╗',
        `║  ${this.title_.padEnd(30)} ║`,
        `║  ${this.message_.padEnd(30)} ║`,
        '║           CANCEL    OK        ║',
        '╚═══════════════════════════════╝',
      ].join('\n');
    }
    open(title: string, message: string): void {
      this.title_ = title;
      this.message_ = message;
      this.open_ = true;
      console.log(`[Android] AlertDialog shown: "${title}"`);
    }
    close(): void {
      this.open_ = false;
      console.log('[Android] AlertDialog dismissed');
    }
    isOpen(): boolean { return this.open_; }
  }

  // AndroidUIFactory satisfies UIComponentFactory as a plain object — functional style.
  // No interface changes required anywhere in the codebase.
  const androidFactory: UIComponentFactory = {
    targetOS: 'linux',
    createButton:    () => new AndroidButton(),
    createTextField: () => new AndroidTextField(),
    createDialog:    () => new AndroidDialog(),
  };

  console.log(`
  AndroidUIFactory created as a plain object literal (functional style).
  Injecting it into UIRendererService — zero changes to UIRendererService:
  `);

  const androidService = new UIRendererService(androidFactory);
  androidService.buildUI();
  androidService.submitForm('Dennis Ritchie');

  // ── Summary ────────────────────────────────────────────────────────────────

  printSeparator('Summary — What Abstract Factory achieved');

  console.log(`
  UIRendererService was written ONCE and never modified.

  Pattern properties demonstrated:
  [OK] Product family consistency  — a factory never mixes macOS + Windows products
  [OK] Client independence         — UIRendererService has zero import of concrete classes
  [OK] Atomic family swap          — changing the factory changes all products at once
  [OK] Open/Closed Principle       — Android factory added without touching UIRendererService
  [OK] Functional and OOP variants — both satisfy UIComponentFactory interface

  The one cost: adding a new product type (e.g., createMenu()) requires
  updating UIComponentFactory interface AND all ConcreteFactory classes.
  That is the well-known "interface rigidity" trade-off of Abstract Factory.
  `);
}

main();
