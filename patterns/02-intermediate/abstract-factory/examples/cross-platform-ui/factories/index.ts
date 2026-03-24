/**
 * factories/index.ts
 *
 * Re-exports all three ConcreteFactory classes.
 * The entry point (index.ts) imports from here — the one place
 * where all concrete factory names are gathered together.
 */

export { MacOSUIFactory } from './macos.factory.js';
export { WindowsUIFactory } from './windows.factory.js';
export { LinuxUIFactory } from './linux.factory.js';
