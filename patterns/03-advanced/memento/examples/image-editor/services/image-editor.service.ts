/**
 * Memento Pattern — Image Editor Example
 * services/image-editor.service.ts
 *
 * ImageEditorService — the Originator participant.
 *
 * Owns the mutable ImageEditorState and is the sole authority over it.
 * Produces ImageStateMemento snapshots via save() and restores state
 * from them via restore(). No other class can read or alter the private
 * state stored inside a memento.
 */

import type { BlendMode, ImageEditorState, ImageFilter } from '../types/index.js';
import { ImageStateMemento } from '../mementos/index.js';

export class ImageEditorService {
  private state: ImageEditorState;

  constructor(initialLayerName = 'Background') {
    this.state = {
      layers: [initialLayerName],
      activeLayer: initialLayerName,
      filters: [],
      blendMode: 'normal',
      opacity: 100,
    };
  }

  // ── Read-only accessors ────────────────────────────────────────────────────

  getLayers(): readonly string[] {
    return [...this.state.layers];
  }

  getActiveLayer(): string | null {
    return this.state.activeLayer;
  }

  getFilters(): readonly ImageFilter[] {
    return this.state.filters.map(f => ({ ...f }));
  }

  getBlendMode(): BlendMode {
    return this.state.blendMode;
  }

  getOpacity(): number {
    return this.state.opacity;
  }

  // ── Mutating operations ────────────────────────────────────────────────────

  /**
   * Add a new named layer to the composition and make it active.
   * @throws if a layer with the same name already exists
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
    console.log(`  [ImageEditorService] Added layer "${name}" (now active)`);
  }

  /**
   * Remove a layer by name.
   * @throws if the layer does not exist or it is the last remaining layer
   */
  removeLayer(name: string): void {
    if (!this.state.layers.includes(name)) {
      throw new Error(`Layer "${name}" not found`);
    }
    if (this.state.layers.length === 1) {
      throw new Error('Cannot remove the last layer');
    }
    const newLayers = this.state.layers.filter(l => l !== name);
    const newActive =
      this.state.activeLayer === name
        ? (newLayers[newLayers.length - 1] ?? null)
        : this.state.activeLayer;
    this.state = { ...this.state, layers: newLayers, activeLayer: newActive };
    console.log(`  [ImageEditorService] Removed layer "${name}"`);
  }

  /**
   * Apply or update a named filter.
   * If a filter with the same name already exists its intensity is updated.
   * @param intensity - 0–100
   */
  setFilter(name: string, intensity: number): void {
    if (intensity < 0 || intensity > 100) {
      throw new RangeError(`Filter intensity must be 0–100, got ${intensity}`);
    }
    const exists = this.state.filters.some(f => f.name === name);
    const newFilters: readonly ImageFilter[] = exists
      ? this.state.filters.map(f =>
          f.name === name ? { name, intensity } : f
        )
      : [...this.state.filters, { name, intensity }];
    this.state = { ...this.state, filters: newFilters };
    console.log(`  [ImageEditorService] Filter "${name}" → ${intensity}`);
  }

  /** Remove a filter by name (no-op if it does not exist). */
  removeFilter(name: string): void {
    this.state = {
      ...this.state,
      filters: this.state.filters.filter(f => f.name !== name),
    };
    console.log(`  [ImageEditorService] Filter "${name}" removed`);
  }

  /** Set the blend mode for the active layer. */
  setBlendMode(mode: BlendMode): void {
    this.state = { ...this.state, blendMode: mode };
    console.log(`  [ImageEditorService] Blend mode → ${mode}`);
  }

  /** Set the overall composition opacity (0–100). */
  setOpacity(opacity: number): void {
    if (opacity < 0 || opacity > 100) {
      throw new RangeError(`Opacity must be 0–100, got ${opacity}`);
    }
    this.state = { ...this.state, opacity };
    console.log(`  [ImageEditorService] Opacity → ${opacity}`);
  }

  // ── Memento operations ─────────────────────────────────────────────────────

  /**
   * Capture the current state as an opaque memento snapshot.
   * The returned token can be stored by the Caretaker but its internal
   * state is inaccessible outside this service.
   *
   * @param label - Optional human-readable description of the checkpoint
   */
  save(label = ''): ImageStateMemento {
    const memento = new ImageStateMemento(this.state, label);
    console.log(
      `  [ImageEditorService] Snapshot saved${label ? ` ("${label}")` : ''} @ ${memento.timestamp.toISOString()}`
    );
    return memento;
  }

  /**
   * Restore the editor to the state stored in the given memento.
   * Only this service can call memento.getState() — the Caretaker cannot.
   *
   * @param memento - The snapshot to restore from
   */
  restore(memento: ImageStateMemento): void {
    const saved = memento.getState();
    this.state = {
      layers: [...saved.layers],
      activeLayer: saved.activeLayer,
      filters: saved.filters.map(f => ({ ...f })),
      blendMode: saved.blendMode,
      opacity: saved.opacity,
    };
    console.log(
      `  [ImageEditorService] Restored to snapshot${memento.label ? ` ("${memento.label}")` : ''} @ ${memento.timestamp.toISOString()}`
    );
  }

  /** Human-readable summary of the current state (for logging / UI). */
  describe(): string {
    const filterList = this.state.filters.length
      ? this.state.filters.map(f => `${f.name}:${f.intensity}`).join(', ')
      : 'none';
    return (
      `layers=[${this.state.layers.join(', ')}] ` +
      `active="${this.state.activeLayer}" ` +
      `filters=[${filterList}] ` +
      `blend=${this.state.blendMode} ` +
      `opacity=${this.state.opacity}`
    );
  }
}
