/**
 * Memento Pattern — Image Editor Example
 * services/history.service.ts
 *
 * HistoryService — the Caretaker participant.
 *
 * Manages a bounded stack of ImageStateMemento tokens.  It NEVER inspects
 * or modifies the contents of a memento — it only stores and retrieves them.
 * The Caretaker decides *when* to save and *which* snapshot to restore, but
 * not *how* — restoring is always delegated back to the Originator.
 *
 * Only the public metadata fields (label, timestamp) are observable here.
 * The internal ImageEditorState is completely hidden behind the memento's
 * hard-private field.
 */

import type { HistoryEntry } from '../types/index.js';
import { ImageStateMemento } from '../mementos/index.js';

export class HistoryService {
  private readonly stack: ImageStateMemento[] = [];
  private readonly maxSize: number;

  /**
   * @param maxSize - Maximum snapshots to keep; oldest are evicted when exceeded
   */
  constructor(maxSize = 50) {
    this.maxSize = maxSize;
  }

  /**
   * Push a snapshot onto the undo stack.
   * If the stack would exceed maxSize, the oldest entry is dropped.
   */
  push(memento: ImageStateMemento): void {
    this.stack.push(memento);
    if (this.stack.length > this.maxSize) {
      this.stack.shift(); // evict oldest
    }
    console.log(
      `  [HistoryService] Stored "${memento.label || '(unlabeled)'}" (stack: ${this.stack.length}/${this.maxSize})`
    );
  }

  /**
   * Pop the most recent snapshot off the stack and return it.
   * Returns `undefined` when the history is empty.
   */
  pop(): ImageStateMemento | undefined {
    const memento = this.stack.pop();
    if (memento) {
      console.log(
        `  [HistoryService] Popped "${memento.label || '(unlabeled)'}" (stack: ${this.stack.length})`
      );
    } else {
      console.log('  [HistoryService] Pop requested on empty stack');
    }
    return memento;
  }

  /**
   * Peek at the most recent snapshot without removing it.
   * Returns `undefined` when the history is empty.
   */
  peek(): ImageStateMemento | undefined {
    return this.stack[this.stack.length - 1];
  }

  /** Number of snapshots currently stored. */
  size(): number {
    return this.stack.length;
  }

  /** True when no snapshots are stored. */
  isEmpty(): boolean {
    return this.stack.length === 0;
  }

  /**
   * Return display-safe metadata for all stored snapshots.
   * The Caretaker can only see label and timestamp — NOT the state contents.
   */
  listEntries(): HistoryEntry[] {
    return this.stack.map((m, i) => ({
      index: i,
      label: m.label,
      timestamp: m.timestamp,
    }));
  }
}
