/**
 * Command Pattern — Document Editor Example
 * Shared types and interfaces for the document-editor scenario.
 */

import type { FormatSpan } from '../../../src/command.js';

export type { FormatSpan };

/**
 * FormatStyle — the set of text styles the editor supports.
 */
export type FormatStyle = 'bold' | 'italic' | 'underline';

/**
 * EditorSnapshot — a point-in-time view of the document state,
 * used for display and assertion in the demo.
 */
export interface EditorSnapshot {
  readonly content: string;
  readonly formatSpanCount: number;
  readonly historyLength: number;
  readonly redoStackLength: number;
}

/**
 * DemoStep — a labelled step to print in the demo runner.
 */
export interface DemoStep {
  readonly label: string;
  readonly description: string;
}
