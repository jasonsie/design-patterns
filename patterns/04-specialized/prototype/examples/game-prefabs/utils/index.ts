/**
 * Utility helpers for the game-prefabs example
 */

import type { Vec3 } from '../types/index.js';

/** Format a Vec3 as a readable coordinate string */
export function formatVec3(pos: Vec3): string {
  return `(${pos.x}, ${pos.y}, ${pos.z})`;
}

/** Print a section divider with an optional title */
export function printSection(title: string): void {
  const bar = '═'.repeat(55);
  console.log(`\n${bar}`);
  console.log(`  ${title}`);
  console.log(bar);
}

/** Print a sub-section header */
export function printSubSection(title: string): void {
  console.log(`\n[ ${title} ]`);
}
