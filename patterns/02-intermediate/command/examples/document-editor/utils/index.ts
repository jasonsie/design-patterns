/**
 * utils/index.ts — shared display helpers for the document-editor demo.
 */

/**
 * printBanner — prints a full-width section header.
 */
export function printBanner(title: string): void {
  const line = '═'.repeat(61);
  console.log(`\n${line}`);
  console.log(`  ${title}`);
  console.log(line);
}

/**
 * printStep — prints a numbered step header.
 */
export function printStep(n: number, label: string): void {
  console.log(`\n[Step ${n}] ${label}`);
}

/**
 * printSeparator — prints a thin divider line.
 */
export function printSeparator(label = ''): void {
  const dashes = '─'.repeat(61);
  console.log(label ? `\n─── ${label} ${'─'.repeat(Math.max(0, 57 - label.length))}` : dashes);
}

/**
 * printHistory — prints a numbered list of history entries.
 */
export function printHistory(entries: string[]): void {
  if (entries.length === 0) {
    console.log('  (empty)');
    return;
  }
  entries.forEach((entry, i) => console.log(`  ${i + 1}. ${entry}`));
}
