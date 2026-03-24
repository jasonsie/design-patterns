import { describe, it, expect, beforeEach } from 'vitest';
import {
  Application,
  MacOSUIFactory,
  WindowsUIFactory,
  LinuxUIFactory,
  MacOSButton,
  MacOSTextField,
  MacOSDialog,
  WindowsButton,
  WindowsTextField,
  WindowsDialog,
  LinuxButton,
  LinuxTextField,
  LinuxDialog,
  createUIFactory,
  type UIComponentFactory,
  type Button,
  type TextField,
  type Dialog,
  type OS,
} from './abstract-factory.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const allFactories: Array<{ name: string; factory: UIComponentFactory; os: OS }> = [
  { name: 'MacOSUIFactory', factory: new MacOSUIFactory(), os: 'macos' },
  { name: 'WindowsUIFactory', factory: new WindowsUIFactory(), os: 'windows' },
  { name: 'LinuxUIFactory', factory: new LinuxUIFactory(), os: 'linux' },
];

// ─── Test 1: Product Family Consistency ───────────────────────────────────────

describe('Abstract Factory: product family consistency — factory only produces its own OS', () => {
  it('MacOSUIFactory produces only macOS products', () => {
    const factory = new MacOSUIFactory();
    expect(factory.createButton().os).toBe('macos');
    expect(factory.createTextField().os).toBe('macos');
    expect(factory.createDialog().os).toBe('macos');
  });

  it('WindowsUIFactory produces only windows products', () => {
    const factory = new WindowsUIFactory();
    expect(factory.createButton().os).toBe('windows');
    expect(factory.createTextField().os).toBe('windows');
    expect(factory.createDialog().os).toBe('windows');
  });

  it('LinuxUIFactory produces only linux products', () => {
    const factory = new LinuxUIFactory();
    expect(factory.createButton().os).toBe('linux');
    expect(factory.createTextField().os).toBe('linux');
    expect(factory.createDialog().os).toBe('linux');
  });

  it('each factory reports the correct targetOS', () => {
    expect(new MacOSUIFactory().targetOS).toBe('macos');
    expect(new WindowsUIFactory().targetOS).toBe('windows');
    expect(new LinuxUIFactory().targetOS).toBe('linux');
  });

  it('factories never produce cross-family products', () => {
    const macFactory = new MacOSUIFactory();
    const winFactory = new WindowsUIFactory();
    const nixFactory = new LinuxUIFactory();

    // A macOS factory must not produce windows or linux products
    const macButton = macFactory.createButton();
    expect(macButton.os).not.toBe('windows');
    expect(macButton.os).not.toBe('linux');

    // A windows factory must not produce macos or linux products
    const winDialog = winFactory.createDialog();
    expect(winDialog.os).not.toBe('macos');
    expect(winDialog.os).not.toBe('linux');

    // A linux factory must not produce macos or windows products
    const nixTextField = nixFactory.createTextField();
    expect(nixTextField.os).not.toBe('macos');
    expect(nixTextField.os).not.toBe('windows');
  });
});

// ─── Test 2: Client Independence — Application Uses Only the Factory Interface ──

describe('Abstract Factory: client independence — Application never uses concrete classes', () => {
  it('Application.getTargetOS() reflects the injected factory', () => {
    for (const { factory, os } of allFactories) {
      const app = new Application(factory);
      expect(app.getTargetOS()).toBe(os);
    }
  });

  it('products returned from Application getters match the injected factory OS', () => {
    for (const { factory, os } of allFactories) {
      const app = new Application(factory);
      expect(app.getButton().os).toBe(os);
      expect(app.getTextField().os).toBe(os);
      expect(app.getDialog().os).toBe(os);
    }
  });

  it('Application.buildUI() works identically for all three factories', () => {
    // The key pattern property: identical client code path for every family
    for (const { factory } of allFactories) {
      const app = new Application(factory);
      // buildUI must not throw regardless of factory
      expect(() => app.buildUI()).not.toThrow();
    }
  });

  it('Application.submitForm() works identically for all three families', () => {
    for (const { factory } of allFactories) {
      const app = new Application(factory);
      expect(() => app.submitForm('Grace Hopper')).not.toThrow();
      // After submit, the text field holds the typed value
      expect(app.getTextField().getValue()).toBe('Grace Hopper');
      // Dialog is closed after acknowledge
      expect(app.getDialog().isOpen()).toBe(false);
    }
  });

  it('injecting a different factory changes the entire product family atomically', () => {
    const macApp = new Application(new MacOSUIFactory());
    const winApp = new Application(new WindowsUIFactory());

    // Same Application class, different factory → completely different products
    expect(macApp.getButton().os).toBe('macos');
    expect(winApp.getButton().os).toBe('windows');
    expect(macApp.getButton().os).not.toBe(winApp.getButton().os);
    expect(macApp.getDialog().os).not.toBe(winApp.getDialog().os);
  });
});

// ─── Test 3: Individual Product Behavior ──────────────────────────────────────

describe('Abstract Factory: individual product behavior — each concrete product fulfills its contract', () => {
  describe('Button', () => {
    it('MacOSButton.render() returns a non-empty string with OS context', () => {
      const btn = new MacOSButton();
      const rendered = btn.render();
      expect(rendered.length).toBeGreaterThan(0);
      expect(typeof rendered).toBe('string');
    });

    it('WindowsButton.onClick() returns a string describing the action', () => {
      const btn = new WindowsButton();
      const result = btn.onClick();
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('LinuxButton.onClick() returns a string describing the action', () => {
      const btn = new LinuxButton();
      const result = btn.onClick();
      expect(typeof result).toBe('string');
      expect(result).toContain('Linux');
    });

    it('all buttons implement the Button interface correctly', () => {
      const buttons: Button[] = [
        new MacOSButton(),
        new WindowsButton(),
        new LinuxButton(),
      ];
      for (const btn of buttons) {
        expect(typeof btn.os).toBe('string');
        expect(typeof btn.render()).toBe('string');
        expect(typeof btn.onClick()).toBe('string');
      }
    });
  });

  describe('TextField', () => {
    it('TextField getValue() returns empty string before any input', () => {
      const fields: TextField[] = [
        new MacOSTextField(),
        new WindowsTextField(),
        new LinuxTextField(),
      ];
      for (const f of fields) {
        expect(f.getValue()).toBe('');
      }
    });

    it('onInput() updates the value returned by getValue()', () => {
      const fields: TextField[] = [
        new MacOSTextField(),
        new WindowsTextField(),
        new LinuxTextField(),
      ];
      for (const f of fields) {
        f.onInput('hello world');
        expect(f.getValue()).toBe('hello world');
      }
    });

    it('render() reflects the updated value after onInput()', () => {
      const field = new MacOSTextField();
      field.onInput('test value');
      expect(field.render()).toContain('test value');
    });

    it('multiple onInput() calls update the value each time', () => {
      const field = new WindowsTextField();
      field.onInput('first');
      expect(field.getValue()).toBe('first');
      field.onInput('second');
      expect(field.getValue()).toBe('second');
    });
  });

  describe('Dialog', () => {
    it('Dialog starts closed (isOpen() === false)', () => {
      const dialogs: Dialog[] = [
        new MacOSDialog(),
        new WindowsDialog(),
        new LinuxDialog(),
      ];
      for (const d of dialogs) {
        expect(d.isOpen()).toBe(false);
      }
    });

    it('open() sets isOpen() to true', () => {
      const dialogs: Dialog[] = [
        new MacOSDialog(),
        new WindowsDialog(),
        new LinuxDialog(),
      ];
      for (const d of dialogs) {
        d.open('Title', 'Body message');
        expect(d.isOpen()).toBe(true);
      }
    });

    it('close() sets isOpen() to false after it was opened', () => {
      const dialogs: Dialog[] = [
        new MacOSDialog(),
        new WindowsDialog(),
        new LinuxDialog(),
      ];
      for (const d of dialogs) {
        d.open('Warning', 'Unsaved changes');
        expect(d.isOpen()).toBe(true);
        d.close();
        expect(d.isOpen()).toBe(false);
      }
    });

    it('render() reflects open state with title content', () => {
      const dialog = new MacOSDialog();
      dialog.open('Confirm Delete', 'This action cannot be undone.');
      const rendered = dialog.render();
      expect(rendered).toContain('Confirm Delete');
      expect(rendered).not.toBe('[macOS Dialog: closed]');
    });

    it('render() when closed returns a closed-state string', () => {
      const dialog = new WindowsDialog();
      expect(dialog.render()).toContain('closed');
    });
  });
});

// ─── Test 4: Functional Variant — createUIFactory() ──────────────────────────

describe('Abstract Factory: functional variant — createUIFactory(os) returns correct family', () => {
  it('createUIFactory("macos") returns a factory producing macos products', () => {
    const factory = createUIFactory('macos');
    expect(factory.targetOS).toBe('macos');
    expect(factory.createButton().os).toBe('macos');
    expect(factory.createTextField().os).toBe('macos');
    expect(factory.createDialog().os).toBe('macos');
  });

  it('createUIFactory("windows") returns a factory producing windows products', () => {
    const factory = createUIFactory('windows');
    expect(factory.targetOS).toBe('windows');
    expect(factory.createButton().os).toBe('windows');
  });

  it('createUIFactory("linux") returns a factory producing linux products', () => {
    const factory = createUIFactory('linux');
    expect(factory.targetOS).toBe('linux');
    expect(factory.createDialog().os).toBe('linux');
  });

  it('functional factory is interchangeable with class-based factory in Application', () => {
    // The Application only depends on UIComponentFactory interface
    // A plain object returned by createUIFactory satisfies that interface
    const fnFactory = createUIFactory('macos');
    const classFactory = new MacOSUIFactory();

    const fnApp = new Application(fnFactory);
    const classApp = new Application(classFactory);

    // Both produce identical product families
    expect(fnApp.getTargetOS()).toBe(classApp.getTargetOS());
    expect(fnApp.getButton().os).toBe(classApp.getButton().os);
    expect(fnApp.getTextField().os).toBe(classApp.getTextField().os);
  });

  it('each call to createUIFactory() returns a new factory instance', () => {
    const f1 = createUIFactory('windows');
    const f2 = createUIFactory('windows');
    // Factories are not cached — each call produces a new object
    expect(f1).not.toBe(f2);
    // But products from both have the same family OS
    expect(f1.createButton().os).toBe(f2.createButton().os);
  });
});
