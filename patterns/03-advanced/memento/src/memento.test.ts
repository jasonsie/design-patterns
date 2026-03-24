import { describe, it, expect, beforeEach } from 'vitest';
import {
  ImageEditor,
  ImageMemento,
  EditHistory,
  createImageState,
  takeSnapshot,
  restoreSnapshot,
  imageStateOps,
  type Filter,
  type BlendMode,
} from './memento.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeEditor(): ImageEditor {
  return new ImageEditor('Background');
}

function makeHistory(): EditHistory {
  return new EditHistory(10);
}

// ─── Test 1: Originator — save() and restore() ────────────────────────────────

describe('Memento: Originator — ImageEditor save() and restore()', () => {
  let editor: ImageEditor;

  beforeEach(() => {
    editor = makeEditor();
  });

  it('save() returns an ImageMemento with a timestamp', () => {
    const memento = editor.save('initial');
    expect(memento).toBeInstanceOf(ImageMemento);
    expect(memento.timestamp).toBeInstanceOf(Date);
    expect(memento.label).toBe('initial');
  });

  it('restore() reverts state to the saved snapshot', () => {
    editor.addLayer('Shadows');
    editor.setFilter('blur', 40);
    editor.setOpacity(80);

    const snapshot = editor.save('before-sharpen');

    // Make further changes
    editor.addLayer('Overlay');
    editor.setFilter('sharpen', 90);
    editor.setOpacity(50);

    expect(editor.getLayers()).toContain('Overlay');
    expect(editor.getOpacity()).toBe(50);

    // Restore
    editor.restore(snapshot);

    expect(editor.getLayers()).not.toContain('Overlay');
    expect(editor.getLayers()).toContain('Shadows');
    expect(editor.getOpacity()).toBe(80);
    expect(editor.getFilters()).toHaveLength(1);
    expect(editor.getFilters()[0]).toMatchObject({ name: 'blur', intensity: 40 });
  });

  it('restore() does not share state references — mutating editor does not corrupt the snapshot', () => {
    editor.addLayer('Highlights');
    const snapshot = editor.save();

    // Mutate the editor after saving
    editor.addLayer('NewLayer');
    editor.setFilter('contrast', 70);

    // Restore — should see Highlights but not NewLayer or contrast filter
    editor.restore(snapshot);
    expect(editor.getLayers()).toContain('Highlights');
    expect(editor.getLayers()).not.toContain('NewLayer');
    expect(editor.getFilters()).toHaveLength(0);
  });

  it('save() captures the full state: layers, filters, blendMode, opacity', () => {
    editor.addLayer('Midtones');
    editor.setFilter('brightness', 60);
    editor.setBlendMode('multiply');
    editor.setOpacity(75);

    const snap = editor.save();

    // Completely reset by restoring to original state via a fresh editor
    const fresh = new ImageEditor('Background');
    fresh.restore(snap);

    expect(fresh.getLayers()).toEqual(['Background', 'Midtones']);
    expect(fresh.getActiveLayer()).toBe('Midtones');
    expect(fresh.getBlendMode()).toBe('multiply');
    expect(fresh.getOpacity()).toBe(75);
    expect(fresh.getFilters()[0]).toMatchObject({ name: 'brightness', intensity: 60 });
  });

  it('multiple save() calls produce independent snapshots', () => {
    const snap1 = editor.save('empty');

    editor.addLayer('Layer1');
    editor.setOpacity(80);
    const snap2 = editor.save('after-layer1');

    editor.addLayer('Layer2');
    editor.setOpacity(50);
    const snap3 = editor.save('after-layer2');

    // Restore to snap1 — only Background layer
    editor.restore(snap1);
    expect(editor.getLayers()).toEqual(['Background']);
    expect(editor.getOpacity()).toBe(100);

    // Restore to snap3 — both layers
    editor.restore(snap3);
    expect(editor.getLayers()).toContain('Layer2');
    expect(editor.getOpacity()).toBe(50);

    // Restore to snap2 — only Layer1
    editor.restore(snap2);
    expect(editor.getLayers()).toContain('Layer1');
    expect(editor.getLayers()).not.toContain('Layer2');
    expect(editor.getOpacity()).toBe(80);
  });
});

// ─── Test 2: Caretaker — EditHistory encapsulation ───────────────────────────

describe('Memento: Caretaker — EditHistory stores and retrieves snapshots without reading state', () => {
  let editor: ImageEditor;
  let history: EditHistory;

  beforeEach(() => {
    editor = makeEditor();
    history = makeHistory();
  });

  it('push() increases stack size and pop() decreases it', () => {
    expect(history.size()).toBe(0);
    expect(history.isEmpty()).toBe(true);

    history.push(editor.save('1'));
    history.push(editor.save('2'));
    expect(history.size()).toBe(2);
    expect(history.isEmpty()).toBe(false);

    history.pop();
    expect(history.size()).toBe(1);
  });

  it('pop() returns the most recently pushed memento (LIFO order)', () => {
    const snap1 = editor.save('first');
    editor.addLayer('After1');
    const snap2 = editor.save('second');

    history.push(snap1);
    history.push(snap2);

    const retrieved = history.pop();
    expect(retrieved?.label).toBe('second');

    const retrieved2 = history.pop();
    expect(retrieved2?.label).toBe('first');
  });

  it('peek() returns the top memento without removing it', () => {
    history.push(editor.save('snapshot'));
    const peeked = history.peek();
    expect(peeked?.label).toBe('snapshot');
    expect(history.size()).toBe(1); // still in the stack
  });

  it('pop() returns undefined on empty history', () => {
    expect(history.pop()).toBeUndefined();
  });

  it('evicts the oldest snapshot when maxSize is exceeded', () => {
    const smallHistory = new EditHistory(3);
    smallHistory.push(editor.save('snap-1'));
    smallHistory.push(editor.save('snap-2'));
    smallHistory.push(editor.save('snap-3'));
    smallHistory.push(editor.save('snap-4')); // should evict snap-1

    expect(smallHistory.size()).toBe(3);

    // The oldest (snap-1) should be gone; snap-2 is now oldest
    const labels = smallHistory.listSnapshots().map(s => s.label);
    expect(labels).not.toContain('snap-1');
    expect(labels).toContain('snap-2');
    expect(labels).toContain('snap-4');
  });

  it('listSnapshots() exposes only label and timestamp — not internal state', () => {
    editor.addLayer('Secret');
    editor.setOpacity(42);
    history.push(editor.save('secret-state'));

    const summaries = history.listSnapshots();
    expect(summaries).toHaveLength(1);

    const summary = summaries[0];
    expect(summary).toHaveProperty('label');
    expect(summary).toHaveProperty('timestamp');
    // Caretaker cannot access layers, filters, opacity, etc.
    expect(summary).not.toHaveProperty('layers');
    expect(summary).not.toHaveProperty('filters');
    expect(summary).not.toHaveProperty('opacity');
  });

  it('round-trip: push then pop restores editor to saved state', () => {
    editor.addLayer('Checkpoint');
    editor.setFilter('brightness', 55);
    const snap = editor.save('checkpoint');
    history.push(snap);

    // Further edits
    editor.addLayer('Risky');
    editor.setFilter('sharpen', 99);

    // Undo via caretaker
    const restored = history.pop();
    expect(restored).toBeDefined();
    editor.restore(restored!);

    expect(editor.getLayers()).toContain('Checkpoint');
    expect(editor.getLayers()).not.toContain('Risky');
    expect(editor.getFilters()[0]).toMatchObject({ name: 'brightness', intensity: 55 });
  });
});

// ─── Test 3: Encapsulation — Memento is opaque to the Caretaker ──────────────

describe('Memento: encapsulation — the Caretaker cannot read or corrupt internal state', () => {
  it('ImageMemento does not expose a public state property', () => {
    const editor = makeEditor();
    editor.addLayer('HiddenLayer');
    const memento = editor.save();

    // The Caretaker can see: label, timestamp — these are intentionally public
    expect(memento.label).toBeDefined();
    expect(memento.timestamp).toBeDefined();

    // The Caretaker cannot access internal state via normal property access
    // TypeScript private class fields (#state) prevent this at runtime too
    const mementoAsAny = memento as unknown as Record<string, unknown>;
    // #state is accessible via Symbol in some environments; check it doesn't appear as 'state'
    expect(mementoAsAny['state']).toBeUndefined();
  });

  it('restoring to a memento does not allow the Caretaker to corrupt the snapshot', () => {
    const editor = makeEditor();
    editor.setOpacity(77);
    const snap = editor.save('protected');

    const history = makeHistory();
    history.push(snap);

    // Caretaker retrieves the memento — it cannot modify internal state
    const retrieved = history.peek()!;

    // Even if someone tries to cast and assign, the frozen internal state is safe
    // (TypeScript type system + Object.freeze prevent this)
    editor.restore(retrieved);
    expect(editor.getOpacity()).toBe(77); // snapshot value intact
  });

  it('modifying editor state after save() does not retroactively change the snapshot', () => {
    const editor = makeEditor();
    editor.setFilter('blur', 20);
    const snap = editor.save();

    // Mutate editor heavily
    editor.removeFilter('blur');
    editor.setFilter('sharpen', 95);
    editor.setBlendMode('darken');
    editor.addLayer('Post-snap layer');

    // Snapshot should still reflect state at time of save()
    const fresh = new ImageEditor('Background');
    fresh.restore(snap);

    expect(fresh.getFilters()).toHaveLength(1);
    expect(fresh.getFilters()[0]).toMatchObject({ name: 'blur', intensity: 20 });
    expect(fresh.getLayers()).not.toContain('Post-snap layer');
    expect(fresh.getBlendMode()).toBe('normal');
  });
});

// ─── Test 4: Functional Variant ───────────────────────────────────────────────

describe('Memento: functional variant — frozen deep-clone snapshots', () => {
  it('createImageState() returns a frozen initial state', () => {
    const state = createImageState('Canvas');
    expect(state.layers).toEqual(['Canvas']);
    expect(state.activeLayer).toBe('Canvas');
    expect(state.opacity).toBe(100);
    expect(state.blendMode).toBe('normal');
    expect(Object.isFrozen(state)).toBe(true);
  });

  it('takeSnapshot() returns a frozen deep-clone independent from the original', () => {
    let state = createImageState();
    state = imageStateOps.addLayer(state, 'A');
    state = imageStateOps.setFilter(state, 'blur', 30);

    const snap = takeSnapshot(state);

    expect(Object.isFrozen(snap)).toBe(true);
    expect(snap.layers).toEqual(state.layers);
    expect(snap.filters).toEqual(state.filters);
    // They are equal in value but independent references
    expect(snap).not.toBe(state);
  });

  it('imageStateOps.addLayer() produces a new state without mutating the original', () => {
    const initial = createImageState('BG');
    const updated = imageStateOps.addLayer(initial, 'NewLayer');

    expect(updated.layers).toContain('NewLayer');
    expect(initial.layers).not.toContain('NewLayer'); // original unchanged
    expect(updated.activeLayer).toBe('NewLayer');
  });

  it('imageStateOps.setFilter() adds and updates filters immutably', () => {
    let state = createImageState();
    state = imageStateOps.setFilter(state, 'blur', 10);
    expect(state.filters).toHaveLength(1);

    // Update existing filter
    state = imageStateOps.setFilter(state, 'blur', 50);
    expect(state.filters).toHaveLength(1);
    expect(state.filters[0]).toMatchObject({ name: 'blur', intensity: 50 });

    // Add a different filter
    state = imageStateOps.setFilter(state, 'sharpen', 80);
    expect(state.filters).toHaveLength(2);
  });

  it('restoreSnapshot() returns the exact snapshot state', () => {
    let state = createImageState();
    state = imageStateOps.setOpacity(state, 60);
    state = imageStateOps.setBlendMode(state, 'screen');

    const snap = takeSnapshot(state);

    // Further mutations
    state = imageStateOps.setOpacity(state, 10);
    state = imageStateOps.setBlendMode(state, 'darken');

    const restored = restoreSnapshot(snap);
    expect(restored.opacity).toBe(60);
    expect(restored.blendMode).toBe('screen');
  });

  it('snapshot history works as a plain array of frozen states', () => {
    let state = createImageState();
    const fHistory: typeof state[] = [];

    state = imageStateOps.addLayer(state, 'Layer1');
    fHistory.push(takeSnapshot(state));

    state = imageStateOps.addLayer(state, 'Layer2');
    fHistory.push(takeSnapshot(state));

    // Undo last action
    const prev = fHistory.pop()!;
    state = restoreSnapshot(prev);
    // After popping the second snapshot, we get state with Layer2 (that's what we pushed)
    expect(state.layers).toContain('Layer1');
    expect(state.layers).toContain('Layer2');

    // Undo again to original
    const first = fHistory.pop()!;
    state = restoreSnapshot(first);
    expect(state.layers).toContain('Layer1');
    expect(state.layers).not.toContain('Layer2');
  });
});
