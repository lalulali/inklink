/**
 * Feature: Viewport Culling System
 * Purpose: Determines which nodes are visible in the current viewport to optimize rendering
 * Dependencies: core types, BoundingBox
 */

import { TreeNode, Position, Transform, BoundingBox } from '@/core/types';

/**
 * Viewport Culler
 * Implements lazy rendering by identifying visible nodes with a buffer
 */
export class ViewportCuller {
  private readonly buffer = 1000; // Buffer in pixels to avoid pop-in

  /**
   * Determine which nodes are visible in the current viewport
   * @param root - Root of the tree
   * @param positions - Map of node positions
   * @param transform - Current pan/zoom transform
   * @param viewportWidth - Width of the SVG container
   * @param viewportHeight - Height of the SVG container
   * @returns Set of visible node IDs
   */
  public getVisibleNodes(
    root: TreeNode,
    positions: Map<string, Position>,
    transform: Transform,
    viewportWidth: number,
    viewportHeight: number,
    isVertical: boolean = false
  ): Set<string> {
    const visibleSet = new Set<string>();
    
    // Calculate viewport bounds in world coordinates
    // screenX = worldX * scale + x -> worldX = (screenX - x) / scale
    const worldBounds: BoundingBox = {
      minX: (-this.buffer - transform.x) / transform.scale,
      minY: (-this.buffer - transform.y) / transform.scale,
      maxX: (viewportWidth + this.buffer - transform.x) / transform.scale,
      maxY: (viewportHeight + this.buffer - transform.y) / transform.scale,
    };
    const rootPos = positions.get(root.id) || { x: 0, y: 0 };

    const traverse = (node: TreeNode) => {
      const pos = positions.get(node.id);
      if (!pos) return;

      const width = node.metadata.width || 0;
      let minX: number;
      let maxX: number;

      if (isVertical || pos.x === rootPos.x) {
        // Vertically layered/root nodes are anchored at their center.
        minX = pos.x - width / 2;
        maxX = pos.x + width / 2;
      } else if (pos.x < rootPos.x) {
        // Left-side nodes are anchored at their right edge.
        minX = pos.x - width;
        maxX = pos.x;
      } else {
        // Right-side nodes are anchored at their left edge.
        minX = pos.x;
        maxX = pos.x + width;
      }

      const nodeBox: BoundingBox = {
        minX,
        minY: pos.y - (node.metadata.height / 2),
        maxX,
        maxY: pos.y + (node.metadata.height / 2),
      };

      if (this.intersects(worldBounds, nodeBox)) {
        visibleSet.add(node.id);
      }

      // If node is collapsed, don't traverse children
      if (!node.collapsed) {
        node.children.forEach(traverse);
      }
    };

    traverse(root);
    return visibleSet;
  }

  /**
   * Check if two bounding boxes intersect
   */
  private intersects(a: BoundingBox, b: BoundingBox): boolean {
    return (
      a.minX <= b.maxX &&
      a.maxX >= b.minX &&
      a.minY <= b.maxY &&
      a.maxY >= b.minY
    );
  }
}


/**
 * A link is worth drawing when at least one endpoint is rendered.
 * Requiring both hid connectors whenever an off-screen parent had an on-screen child.
 */
export function isLinkVisible(sourceId: string, targetId: string, visibleIds: Set<string>): boolean {
  return visibleIds.has(sourceId) || visibleIds.has(targetId);
}
