/**
 * Memento Pattern — Image Editor Example
 * mementos/image-state.memento.ts
 *
 * ImageStateMemento — the Memento participant.
 *
 * Stores a deep-frozen snapshot of ImageEditorState. The private class field
 * `#state` is hard-private: nothing outside this class definition can read it,
 * which enforces the encapsulation guarantee of the Memento pattern.
 *
 * Only ImageEditorService (the Originator) calls `getState()` because it is
 * the sole module that knows the method exists and understands the type it
 * returns. The HistoryService (Caretaker) holds references to this class but
 * can only observe `label` and `timestamp` — never the internal state.
 */

import type { ImageEditorState, SnapshotMeta } from '../types/index.js';

export class ImageStateMemento implements SnapshotMeta {
  /** Hard-private: inaccessible outside this class, even via a cast */
  readonly #state: ImageEditorState;

  /** Wall-clock time at which the snapshot was taken */
  readonly timestamp: Date;

  /** Human-readable description, e.g. "before aggressive sharpen" */
  readonly label: string;

  /**
   * @param state - Current editor state to snapshot
   * @param label - Optional description for this checkpoint
   *
   * The constructor deep-freezes the state so the snapshot is immutable
   * even if the Originator later mutates its own internal copy.
   */
  constructor(state: ImageEditorState, label = '') {
    this.#state = Object.freeze({
      ...state,
      layers: Object.freeze([...state.layers]),
      filters: Object.freeze(state.filters.map(f => Object.freeze({ ...f }))),
    }) as ImageEditorState;
    this.timestamp = new Date();
    this.label = label;
  }

  /**
   * Return the stored state.
   *
   * Intentionally named to signal its internal nature. Called only by
   * ImageEditorService.restore() — the Caretaker never invokes this.
   *
   * @internal
   */
  getState(): ImageEditorState {
    return this.#state;
  }
}
