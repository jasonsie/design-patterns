/**
 * utils/index.ts
 *
 * Pure domain helpers for the cross-platform UI example.
 * No pattern classes, no side effects — only formatting and detection utilities.
 */

import type { OS, UIComponentFactory } from '../types/index.js';

// ─── OS detection ─────────────────────────────────────────────────────────────

/**
 * Detect the target OS from the environment variable TARGET_OS.
 * Falls back to the provided default if the variable is absent or invalid.
 *
 * In a real app this would read process.platform or a build-time constant.
 * Using an env var here keeps the demo runnable on any machine.
 */
export function detectOS(fallback: OS = 'macos'): OS {
  const raw = process.env['TARGET_OS'];
  if (raw === 'macos' || raw === 'windows' || raw === 'linux') return raw;
  return fallback;
}

// ─── Display helpers ──────────────────────────────────────────────────────────

/**
 * Print a labelled section separator to the console.
 * Used by the demo runner to visually separate scenes.
 */
export function printSeparator(label: string): void {
  const line = '─'.repeat(62);
  console.log(`\n${line}`);
  console.log(`  ${label}`);
  console.log(line);
}

/**
 * Format an OS name to its display label, including the native widget toolkit.
 *
 * @example
 * osLabel('macos')   // "macOS  (NSKit — NSButton, NSTextField, NSAlert)"
 * osLabel('windows') // "Windows (Fluent — Button, TextBox, MessageBox)"
 * osLabel('linux')   // "Linux  (GTK/Adwaita — GtkButton, GtkEntry, GtkDialog)"
 */
export function osLabel(os: OS): string {
  const labels: Record<OS, string> = {
    macos:   'macOS   (NSKit — NSButton, NSTextField, NSAlert)',
    windows: 'Windows (Fluent Design — Button, TextBox, MessageBox)',
    linux:   'Linux   (GTK/Adwaita — GtkButton, GtkEntry, GtkDialog)',
  };
  return labels[os];
}

/**
 * Assert that every product created by a factory belongs to the same OS family.
 * Returns a one-line summary string for console output.
 *
 * This helper makes the "family consistency" guarantee visible in the demo.
 */
export function assertFamilyConsistency(factory: UIComponentFactory): string {
  const btn    = factory.createButton();
  const tf     = factory.createTextField();
  const dialog = factory.createDialog();

  const consistent =
    btn.os === factory.targetOS &&
    tf.os  === factory.targetOS &&
    dialog.os === factory.targetOS;

  return consistent
    ? `[OK] All products from ${factory.targetOS} factory have os === "${factory.targetOS}"`
    : `[FAIL] Family mismatch detected in ${factory.targetOS} factory`;
}
