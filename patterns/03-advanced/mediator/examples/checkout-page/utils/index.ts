/**
 * Shared display utilities for the checkout-page demo runner.
 */

/** Formats a cents value as a dollar string, e.g. 1099 → "$10.99". */
export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Prints a titled section separator to stdout. */
export function separator(label: string): void {
  const line = '─'.repeat(54);
  console.log(`\n${line}`);
  console.log(`  ${label}`);
  console.log(line);
}

/** Prints the double-line banner used at start and end of the demo. */
export function banner(text: string): void {
  const bar = '═'.repeat(54);
  console.log(bar);
  console.log(`  ${text}`);
  console.log(bar);
}
