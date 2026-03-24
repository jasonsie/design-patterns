/**
 * Utility helpers for the text-editor Flyweight example.
 */

import type { CharacterStyleProps, PageLayout } from '../types/index.js';

/**
 * The five distinct visual styles that appear throughout the demo document.
 * These map directly to the five CharacterStyle flyweights that will be
 * created (and subsequently shared across all 10,000 characters).
 */
export const DOCUMENT_STYLES: CharacterStyleProps[] = [
  { font: 'Arial',   sizePt: 12, color: '#1a1a1a', bold: false, italic: false, label: 'Body text'   },
  { font: 'Arial',   sizePt: 12, color: '#1a1a1a', bold: true,  italic: false, label: 'Bold'        },
  { font: 'Arial',   sizePt: 12, color: '#1a1a1a', bold: false, italic: true,  label: 'Italic'      },
  { font: 'Georgia', sizePt: 18, color: '#2c2c2c', bold: true,  italic: false, label: 'Heading'     },
  { font: 'Courier', sizePt: 11, color: '#555555', bold: false, italic: false, label: 'Inline code' },
];

/** Sample text whose characters are cycled when populating the document. */
export const SAMPLE_TEXT = 'The quick brown fox jumps over the lazy dog. ';

/** Total number of characters to insert into the demo document. */
export const TOTAL_CHARACTERS = 10_000;

/** Page layout constants for cursor advancement and line wrapping. */
export const PAGE_LAYOUT: PageLayout = {
  charWidthPx: 8,
  lineHeightPx: 16,
  pageWidthPx: 800,
};

/**
 * Format a style entry as a compact human-readable string.
 * Example: "Arial 12pt #1a1a1a bold"
 */
export function formatStyleLabel(style: CharacterStyleProps): string {
  const modifiers: string[] = [];
  if (style.bold) modifiers.push('bold');
  if (style.italic) modifiers.push('italic');
  const suffix = modifiers.length > 0 ? ` ${modifiers.join(' ')}` : '';
  return `${style.font} ${style.sizePt}pt ${style.color}${suffix}`;
}
