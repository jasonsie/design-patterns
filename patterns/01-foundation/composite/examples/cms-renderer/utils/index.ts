import type {
  PageComponent,
  RenderContext,
  RenderTreeNode,
  ComponentType,
} from '../types/index.js';

// ─── Indentation ──────────────────────────────────────────────────────────────

/**
 * indent() — produce a string of `n` two-space indentation levels.
 * Pure utility, no side effects.
 */
export function indent(depth: number): string {
  return '  '.repeat(depth);
}

// ─── Tree Diagnostics ─────────────────────────────────────────────────────────

/**
 * buildRenderTree() — recursively build a diagnostic snapshot of the
 * PageComponent tree as plain data (RenderTreeNode).
 *
 * Useful for logging, debugging, and testing tree structure without
 * triggering any rendering logic. Works uniformly on any PageComponent
 * whether it is a Leaf or a LayoutContainer.
 */
export function buildRenderTree(
  component: PageComponent,
  depth = 0,
): RenderTreeNode {
  return {
    id: component.metadata.id,
    type: component.metadata.type as ComponentType,
    label: component.metadata.label,
    depth,
    children: component
      .getChildren()
      .map((child) => buildRenderTree(child, depth + 1)),
  };
}

/**
 * countNodes() — count total nodes in the tree (leaves + composites).
 * Demonstrates uniform traversal: works identically on any PageComponent.
 */
export function countNodes(component: PageComponent): number {
  const children = component.getChildren();
  if (children.length === 0) return 1; // leaf base case
  return 1 + children.reduce((sum, child) => sum + countNodes(child), 0);
}

/**
 * countLeafNodes() — count only leaf nodes (nodes with no children).
 */
export function countLeafNodes(component: PageComponent): number {
  const children = component.getChildren();
  if (children.length === 0) return 1;
  return children.reduce((sum, child) => sum + countLeafNodes(child), 0);
}

/**
 * maxDepth() — calculate the maximum nesting depth of the tree.
 */
export function maxDepth(component: PageComponent, current = 0): number {
  const children = component.getChildren();
  if (children.length === 0) return current;
  return Math.max(...children.map((c) => maxDepth(c, current + 1)));
}

/**
 * findById() — search the tree for a component with a given id.
 * Returns undefined if not found.
 */
export function findById(
  component: PageComponent,
  id: string,
): PageComponent | undefined {
  if (component.metadata.id === id) return component;
  for (const child of component.getChildren()) {
    const found = findById(child, id);
    if (found) return found;
  }
  return undefined;
}

/**
 * collectMetadata() — collect all component metadata in depth-first order.
 * Works uniformly on any subtree without knowing about LayoutContainer.
 */
export function collectMetadata(
  component: PageComponent,
): Array<{ id: string; type: string; label?: string; depth: number }> {
  const results: Array<{
    id: string;
    type: string;
    label?: string;
    depth: number;
  }> = [];
  collectMetadataInto(component, 0, results);
  return results;
}

function collectMetadataInto(
  component: PageComponent,
  depth: number,
  out: Array<{ id: string; type: string; label?: string; depth: number }>,
): void {
  out.push({
    id: component.metadata.id,
    type: component.metadata.type,
    label: component.metadata.label,
    depth,
  });
  for (const child of component.getChildren()) {
    collectMetadataInto(child, depth + 1, out);
  }
}

// ─── Tree Visualization ───────────────────────────────────────────────────────

/**
 * printRenderTree() — print a visual representation of the component tree.
 * Output example:
 *
 *   [layout-container] page (depth 0)
 *     [layout-container] hero (depth 1)
 *       [text-block] headline (depth 2)
 *       [carousel] hero-carousel (depth 2)
 *     [layout-container] body (depth 1)
 *       [image-grid] gallery (depth 2)
 */
export function printRenderTree(component: PageComponent, depth = 0): string {
  const pad = indent(depth);
  const label = component.metadata.label
    ? ` "${component.metadata.label}"`
    : '';
  const line = `${pad}[${component.metadata.type}] ${component.metadata.id}${label} (depth ${depth})`;
  const childLines = component
    .getChildren()
    .map((c) => printRenderTree(c, depth + 1))
    .join('\n');
  return childLines ? `${line}\n${childLines}` : line;
}

/**
 * separator() — section divider for demo console output.
 */
export function separator(label: string): void {
  const line = '─'.repeat(60);
  console.log(`\n${line}`);
  console.log(`  ${label}`);
  console.log(line);
}

/**
 * makeCtx() — create a RenderContext with defaults.
 * Shorthand for demo code.
 */
export function makeCtx(
  overrides: Partial<RenderContext> = {},
): RenderContext {
  return {
    theme: 'light',
    viewport: 'desktop',
    locale: 'en',
    depth: 0,
    ...overrides,
  };
}
