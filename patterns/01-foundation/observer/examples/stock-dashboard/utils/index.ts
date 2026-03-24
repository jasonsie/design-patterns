// ─── Pure utility helpers — no pattern classes, no side effects ───────────────

import type { TickDirection } from '../types/index.js';

/**
 * Format a USD price value.
 * e.g., 185.5 → "$185.50"
 */
export function formatPrice(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

/**
 * Format a price change as percent + dollar.
 * e.g., (2.35, 4.50) → "+2.35% (+$4.50)"
 */
export function formatChange(changePercent: number, changeDollars: number): string {
  const sign = changePercent >= 0 ? '+' : '';
  const dSign = changeDollars >= 0 ? '+' : '';
  return `${sign}${changePercent.toFixed(2)}% (${dSign}${formatPrice(Math.abs(changeDollars))})`;
}

/**
 * Map a TickDirection to a display arrow.
 */
export function directionArrow(direction: TickDirection): string {
  switch (direction) {
    case 'up':   return '▲';
    case 'down': return '▼';
    case 'flat': return '─';
  }
}

/**
 * Format a Date as HH:MM:SS for compact display in logs.
 */
export function formatTimestamp(date: Date): string {
  return date.toTimeString().slice(0, 8);
}

/**
 * Format a large number with commas.
 * e.g., 1200000 → "1,200,000"
 */
export function formatVolume(volume: number): string {
  return volume.toLocaleString('en-US');
}

/**
 * Print a visual section separator.
 */
export function separator(label: string): void {
  console.log(`\n${'─'.repeat(65)}`);
  console.log(`  ${label}`);
  console.log('─'.repeat(65));
}

/**
 * Simulate a network delay (for demos and tests).
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
