/**
 * Utility helpers for the app-config example.
 */

/** Print a labelled section separator to stdout. */
export function separator(label: string): void {
  const line = '─'.repeat(60);
  console.log(`\n${line}`);
  console.log(`  ${label}`);
  console.log(line);
}

/** Print a blank line — improves readability in dense console output. */
export function blank(): void {
  console.log('');
}
