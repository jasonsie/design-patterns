/**
 * Memento Pattern — Image Editor Example
 * types/index.ts
 *
 * All shared interfaces and types for the image-editor scenario.
 * These are pure data contracts; no class implementations live here.
 */

/** Supported blend modes for a layer composition */
export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten';

/** A single post-processing filter applied to the image */
export interface ImageFilter {
  readonly name: string;
  readonly intensity: number; // 0–100
}

/**
 * The full internal state of the image editor.
 * This is what gets captured inside a memento — the Caretaker
 * never sees this type directly.
 */
export interface ImageEditorState {
  readonly layers: readonly string[];
  readonly activeLayer: string | null;
  readonly filters: readonly ImageFilter[];
  readonly blendMode: BlendMode;
  readonly opacity: number; // 0–100
}

/**
 * Public metadata exposed by a memento.
 * The Caretaker can read these fields for display purposes
 * without touching the actual stored state.
 */
export interface SnapshotMeta {
  readonly label: string;
  readonly timestamp: Date;
}

/** Summary returned by the history service for listing stored snapshots */
export interface HistoryEntry extends SnapshotMeta {
  readonly index: number;
}
