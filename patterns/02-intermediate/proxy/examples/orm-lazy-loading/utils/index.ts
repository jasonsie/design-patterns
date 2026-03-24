/**
 * Utilities for the orm-lazy-loading demo.
 *
 * Provides lightweight formatting helpers so the entry-point main() stays
 * focused on demonstrating proxy behaviour rather than on console layout.
 */

/** Print a full-width section separator with a title. */
export function printSection(title: string): void {
  const line = '═'.repeat(63);
  console.log(`\n${line}`);
  console.log(`  ${title}`);
  console.log(line);
}

/** Print a scenario heading (sub-section within the demo). */
export function printScenario(label: string): void {
  console.log(`\n>> ${label}`);
}

/** Print a key/value observation line. */
export function printObservation(label: string, value: string | number): void {
  console.log(`   ${label}: ${value}`);
}

/** Print a bulleted list item. */
export function printBullet(text: string): void {
  console.log(`     - ${text}`);
}
