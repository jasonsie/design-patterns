/**
 * Memento Pattern — Image Editor State Snapshots
 *
 * Intent (GoF): Without violating encapsulation, capture and externalize an
 * object's internal state so that the object can be restored to this state later.
 *
 * Participants:
 *   - ImageState        : the internal state value object (kept private to Originator)
 *   - ImageMemento      : Memento — opaque token; only ImageEditor can create/read it
 *   - ImageEditor       : Originator — creates and consumes mementos
 *   - EditHistory       : Caretaker — stores the stack of mementos without inspecting them
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

/** Blend modes available in the image editor */
export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';

/** A single filter applied to the image */
export interface Filter {
  readonly name: string;
  readonly intensity: number; // 0–100
}

/**
 * ImageState — the internal state of the Originator.
 *
 * This type is deliberately kept internal to the Originator module.
 * The Caretaker never sees or touches this structure — it only holds
 * an opaque `ImageMemento` token.
 */
interface ImageState {
  readonly layers: readonly string[];
  readonly activeLayer: string | null;
  readonly filters: readonly Filter[];
  readonly blendMode: BlendMode;
  readonly opacity: number; // 0–100
}

// ─── Memento ──────────────────────────────────────────────────────────────────

/**
 * ImageMemento — the Memento.
 *
 * An opaque snapshot of `ImageState`. The `#state` field uses a private class
 * field (hard private) so it is inaccessible to anything outside this class —
 * including the Caretaker.
 *
 * Only `ImageEditor` (the Originator) can call `getState()`, because it is the
 * only code in this module that knows the method exists and what to do with the
 * result. The Caretaker holds `ImageMemento` references but can only pass them
 * back to the Originator — it cannot read their contents.
 */
export class ImageMemento {
  /** Hard-private: accessible only within this class definition */
  readonly #state: ImageState;

  /** The wall-clock timestamp at which this snapshot was taken */
  readonly timestamp: Date;

  /** Optional human-readable label for the snapshot (e.g., "before sharpen") */
  readonly label: string;

  /** @internal — Originator-only constructor */
  constructor(state: ImageState, label = '') {
    // Deep-freeze the snapshot so the Caretaker cannot mutate it even via a cast
    this.#state = Object.freeze({
      ...state,
      layers: Object.freeze([...state.layers]),
      filters: Object.freeze(state.filters.map(f => Object.freeze({ ...f }))),
    }) as ImageState;
    this.timestamp = new Date();
    this.label = label;
  }

  /**
   * Retrieve the stored state — intentionally named to signal it is internal.
   * The Caretaker never knows this method exists; it just holds the memento.
   * @internal Called only by ImageEditor.restore()
   */
  getState(): ImageState {
    return this.#state;
  }
}

// ─── Originator ───────────────────────────────────────────────────────────────

/**
 * ImageEditor — the Originator.
 *
 * Owns the mutable `ImageState` and is the sole authority over it.
 * Produces `ImageMemento` snapshots via `save()` and restores from them
 * via `restore()`. No other class can read or alter the state inside a memento.
 */
export class ImageEditor {
  private state: ImageState;

  constructor(initialLayerName = 'Background') {
    this.state = {
      layers: [initialLayerName],
      activeLayer: initialLayerName,
      filters: [],
      blendMode: 'normal',
      opacity: 100,
    };
  }

  // ── Read-only accessors ──────────────────────────────────────────────────

  /** Returns a copy of the current layer list (defensive copy). */
  getLayers(): readonly string[] {
    return [...this.state.layers];
  }

  /** Returns the name of the currently active layer, or null if empty. */
  getActiveLayer(): string | null {
    return this.state.activeLayer;
  }

  /** Returns a copy of the current filter list. */
  getFilters(): readonly Filter[] {
    return this.state.filters.map(f => ({ ...f }));
  }

  /** Returns the current blend mode. */
  getBlendMode(): BlendMode {
    return this.state.blendMode;
  }

  /** Returns the current opacity (0–100). */
  getOpacity(): number {
    return this.state.opacity;
  }

  // ── Mutating operations ──────────────────────────────────────────────────

  /**
   * Add a new layer to the image.
   * @param name - Unique name for the new layer
   */
  addLayer(name: string): void {
    if (this.state.layers.includes(name)) {
      throw new Error(`Layer "${name}" already exists`);
    }
    this.state = {
      ...this.state,
      layers: [...this.state.layers, name],
      activeLayer: name,
    };
    console.log(`[ImageEditor] Added layer "${name}" (now active)`);
  }

  /**
   * Remove a layer by name. Cannot remove the last remaining layer.
   * @param name - Name of the layer to remove
   */
  removeLayer(name: string): void {
    if (!this.state.layers.includes(name)) {
      throw new Error(`Layer "${name}" not found`);
    }
    if (this.state.layers.length === 1) {
      throw new Error('Cannot remove the last layer');
    }
    const newLayers = this.state.layers.filter(l => l !== name);
    const newActive = this.state.activeLayer === name
      ? (newLayers[newLayers.length - 1] ?? null)
      : this.state.activeLayer;
    this.state = { ...this.state, layers: newLayers, activeLayer: newActive };
    console.log(`[ImageEditor] Removed layer "${name}"`);
  }

  /**
   * Set the active layer.
   * @param name - Name of the layer to activate
   */
  setActiveLayer(name: string): void {
    if (!this.state.layers.includes(name)) {
      throw new Error(`Layer "${name}" not found`);
    }
    this.state = { ...this.state, activeLayer: name };
    console.log(`[ImageEditor] Active layer → "${name}"`);
  }

  /**
   * Apply or update a filter on the current image.
   * If a filter with the same name already exists, its intensity is updated.
   * @param name - Filter name (e.g., 'sharpen', 'blur', 'brightness')
   * @param intensity - Intensity value 0–100
   */
  setFilter(name: string, intensity: number): void {
    if (intensity < 0 || intensity > 100) {
      throw new RangeError(`Filter intensity must be 0–100, got ${intensity}`);
    }
    const existing = this.state.filters.find(f => f.name === name);
    const newFilters = existing
      ? this.state.filters.map(f => f.name === name ? { name, intensity } : f)
      : [...this.state.filters, { name, intensity }];
    this.state = { ...this.state, filters: newFilters };
    console.log(`[ImageEditor] Filter "${name}" set to ${intensity}`);
  }

  /**
   * Remove a filter by name.
   * @param name - Filter name to remove
   */
  removeFilter(name: string): void {
    this.state = {
      ...this.state,
      filters: this.state.filters.filter(f => f.name !== name),
    };
    console.log(`[ImageEditor] Filter "${name}" removed`);
  }

  /**
   * Set the blend mode for the active layer.
   * @param mode - One of the supported blend modes
   */
  setBlendMode(mode: BlendMode): void {
    this.state = { ...this.state, blendMode: mode };
    console.log(`[ImageEditor] Blend mode → ${mode}`);
  }

  /**
   * Set the opacity of the current layer composition.
   * @param opacity - 0 (transparent) to 100 (opaque)
   */
  setOpacity(opacity: number): void {
    if (opacity < 0 || opacity > 100) {
      throw new RangeError(`Opacity must be 0–100, got ${opacity}`);
    }
    this.state = { ...this.state, opacity };
    console.log(`[ImageEditor] Opacity → ${opacity}`);
  }

  // ── Memento operations ───────────────────────────────────────────────────

  /**
   * Capture the current state as a memento (snapshot).
   * The returned token is opaque — the Caretaker holds it but cannot read it.
   * @param label - Optional description for the snapshot
   * @returns An opaque ImageMemento token
   */
  save(label = ''): ImageMemento {
    const memento = new ImageMemento(this.state, label);
    console.log(`[ImageEditor] Snapshot saved${label ? ` ("${label}")` : ''} at ${memento.timestamp.toISOString()}`);
    return memento;
  }

  /**
   * Restore the editor to the state captured in the given memento.
   * @param memento - The snapshot to restore from
   */
  restore(memento: ImageMemento): void {
    const saved = memento.getState();
    this.state = {
      layers: [...saved.layers],
      activeLayer: saved.activeLayer,
      filters: saved.filters.map(f => ({ ...f })),
      blendMode: saved.blendMode,
      opacity: saved.opacity,
    };
    console.log(`[ImageEditor] Restored to snapshot${memento.label ? ` ("${memento.label}")` : ''} from ${memento.timestamp.toISOString()}`);
  }

  /** Return a human-readable summary of the current state (for logging/UI). */
  describe(): string {
    const filterList = this.state.filters.length
      ? this.state.filters.map(f => `${f.name}:${f.intensity}`).join(', ')
      : 'none';
    return `layers=[${this.state.layers.join(', ')}] active="${this.state.activeLayer}" filters=[${filterList}] blend=${this.state.blendMode} opacity=${this.state.opacity}`;
  }
}

// ─── Caretaker ────────────────────────────────────────────────────────────────

/**
 * EditHistory — the Caretaker.
 *
 * Manages a stack of `ImageMemento` tokens. It NEVER inspects or modifies
 * the contents of a memento — it only stores and retrieves them.
 * The Caretaker is responsible for deciding *when* to save and *which*
 * snapshot to restore, but not *how* — that's the Originator's job.
 */
export class EditHistory {
  private readonly stack: ImageMemento[] = [];
  private readonly maxSize: number;

  /**
   * @param maxSize - Maximum number of snapshots to retain (oldest are evicted)
   */
  constructor(maxSize = 50) {
    this.maxSize = maxSize;
  }

  /**
   * Push a snapshot onto the history stack.
   * If the stack exceeds `maxSize`, the oldest snapshot is dropped.
   * @param memento - The opaque snapshot to store
   */
  push(memento: ImageMemento): void {
    this.stack.push(memento);
    if (this.stack.length > this.maxSize) {
      this.stack.shift(); // evict oldest
    }
    console.log(`[EditHistory] Stored snapshot (stack size: ${this.stack.length}/${this.maxSize})`);
  }

  /**
   * Pop the most recent snapshot off the stack and return it.
   * Returns `undefined` if the history is empty.
   */
  pop(): ImageMemento | undefined {
    const memento = this.stack.pop();
    console.log(`[EditHistory] Popped snapshot (stack size: ${this.stack.length})`);
    return memento;
  }

  /**
   * Peek at the most recent snapshot without removing it.
   * Returns `undefined` if the history is empty.
   */
  peek(): ImageMemento | undefined {
    return this.stack[this.stack.length - 1];
  }

  /** Return the number of snapshots currently stored. */
  size(): number {
    return this.stack.length;
  }

  /** Returns true if there are no snapshots stored. */
  isEmpty(): boolean {
    return this.stack.length === 0;
  }

  /**
   * Return a summary list of all stored snapshots (labels and timestamps).
   * Note: the Caretaker can only see the label and timestamp — NOT the state.
   */
  listSnapshots(): Array<{ label: string; timestamp: Date }> {
    return this.stack.map(m => ({ label: m.label, timestamp: m.timestamp }));
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional Memento — state management without classes.
 *
 * In a functional style, "state" is an immutable value and a "memento" is
 * simply a frozen deep-clone of that value. There is no encapsulation breach
 * because the state is treated as a plain data object — the "private" contract
 * is enforced by convention (the caretaker is a separate function/module that
 * does not mutate the snapshot).
 *
 * This variant is idiomatic for React/Redux-style architectures where state
 * is an immutable record and history is a plain array of past states.
 */

export interface FunctionalImageState {
  readonly layers: readonly string[];
  readonly activeLayer: string | null;
  readonly filters: readonly Filter[];
  readonly blendMode: BlendMode;
  readonly opacity: number;
}

/** Create a new initial state */
export function createImageState(initialLayer = 'Background'): FunctionalImageState {
  return Object.freeze({
    layers: Object.freeze([initialLayer]),
    activeLayer: initialLayer,
    filters: Object.freeze([]),
    blendMode: 'normal' as BlendMode,
    opacity: 100,
  });
}

/**
 * Take a snapshot — a frozen deep-clone of the state.
 * `Object.freeze` + `structuredClone` ensures the snapshot is immutable
 * and completely independent of the original state reference.
 */
export function takeSnapshot(state: FunctionalImageState): FunctionalImageState {
  return Object.freeze(structuredClone(state)) as FunctionalImageState;
}

/** Restore state from a snapshot (just returns the snapshot — it's already correct) */
export function restoreSnapshot(snapshot: FunctionalImageState): FunctionalImageState {
  return snapshot; // already frozen deep-clone
}

/** Functional state updaters — each returns a new state, never mutating the original */
export const imageStateOps = {
  addLayer: (state: FunctionalImageState, name: string): FunctionalImageState =>
    Object.freeze({ ...state, layers: Object.freeze([...state.layers, name]), activeLayer: name }),

  setFilter: (state: FunctionalImageState, name: string, intensity: number): FunctionalImageState => {
    const exists = state.filters.some(f => f.name === name);
    const filters = exists
      ? state.filters.map(f => f.name === name ? Object.freeze({ name, intensity }) : f)
      : Object.freeze([...state.filters, Object.freeze({ name, intensity })]);
    return Object.freeze({ ...state, filters });
  },

  setOpacity: (state: FunctionalImageState, opacity: number): FunctionalImageState =>
    Object.freeze({ ...state, opacity }),

  setBlendMode: (state: FunctionalImageState, blendMode: BlendMode): FunctionalImageState =>
    Object.freeze({ ...state, blendMode }),
};

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Memento Pattern Demo — Image Editor State Snapshots');
  console.log('═══════════════════════════════════════════════════════');

  const editor = new ImageEditor('Background');
  const history = new EditHistory(50);

  // ── OOP Variant ──────────────────────────────────────────────────────────

  console.log('\n── Initial state ───────────────────────────────────────');
  console.log(editor.describe());

  // Make some edits, save a checkpoint
  editor.addLayer('Shadows');
  editor.setFilter('brightness', 80);
  editor.setOpacity(90);

  console.log('\n── Saving checkpoint before risky edits ────────────────');
  const checkpoint = editor.save('pre-sharpen checkpoint');
  history.push(checkpoint);
  console.log('State:', editor.describe());

  // Make more (risky) edits
  editor.addLayer('Overlay');
  editor.setFilter('sharpen', 95);
  editor.setFilter('contrast', 75);
  editor.setBlendMode('overlay');
  editor.setOpacity(60);

  console.log('\n── After risky edits ───────────────────────────────────');
  console.log('State:', editor.describe());

  // Undo — restore to checkpoint
  console.log('\n── Restoring to checkpoint ─────────────────────────────');
  const snap = history.pop();
  if (snap) {
    editor.restore(snap);
  }
  console.log('State after restore:', editor.describe());

  console.log('\n── History snapshots ───────────────────────────────────');
  const list = history.listSnapshots();
  console.log(list.length === 0 ? '(empty — all snapshots consumed)' : list);

  // ── Functional Variant ───────────────────────────────────────────────────

  console.log('\n── Functional Variant ──────────────────────────────────');
  let fState = createImageState('Background');
  const fHistory: FunctionalImageState[] = [];

  fState = imageStateOps.addLayer(fState, 'Midtones');
  fState = imageStateOps.setFilter(fState, 'blur', 30);
  fState = imageStateOps.setOpacity(fState, 85);

  // Save snapshot before changes
  fHistory.push(takeSnapshot(fState));
  console.log('Functional state before changes:', JSON.stringify(fState));

  fState = imageStateOps.setFilter(fState, 'sharpen', 90);
  fState = imageStateOps.setBlendMode(fState, 'multiply');
  console.log('Functional state after changes:', JSON.stringify(fState));

  // Restore
  const fSnapshot = fHistory.pop();
  if (fSnapshot) {
    fState = restoreSnapshot(fSnapshot);
  }
  console.log('Functional state after restore:', JSON.stringify(fState));

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('  Key observation: EditHistory never read memento state.');
  console.log('  Only ImageEditor.restore() accessed the snapshot data.');
  console.log('═══════════════════════════════════════════════════════');
}

demo().catch(console.error);
