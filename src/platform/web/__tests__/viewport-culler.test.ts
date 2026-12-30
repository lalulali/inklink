import { ViewportCuller, isLinkVisible } from '../viewport-culler';
import type { TreeNode } from '@/core/types/tree-node';
import type { Position } from '@/core/types';

function makeNode(id: string, x: number, width = 100, height = 20): TreeNode {
  return {
    id,
    content: id,
    depth: 1,
    children: [],
    parent: null,
    collapsed: false,
    color: '',
    metadata: {
      x,
      y: 0,
      width,
      height,
      visible: true,
      highlighted: false,
    },
  };
}

describe('ViewportCuller', () => {
  it('uses the right-edge anchor box for left-side nodes', () => {
    const root = makeNode('root', 0, 100, 20);
    const left = makeNode('left', -150, 100, 20); // occupies [-250, -150]
    root.children = [left];

    const positions = new Map<string, Position>([
      ['root', { x: 0, y: 0 }],
      ['left', { x: -150, y: 0 }],
    ]);

    // At scale 50 the 100px viewport + 1000px buffer spans only 42 world units.
    // worldBounds X = [-260, -218], which intersects the real left-side box
    // [-250, -150] but not the old right-anchored box [-150, -50].
    const culler = new ViewportCuller();
    const visible = culler.getVisibleNodes(
      root,
      positions,
      { x: 12000, y: 0, scale: 50 },
      100,
      100,
      false
    );

    expect(visible.has('left')).toBe(true);
  });

  it('keeps a link visible when only one endpoint is in the viewport', () => {
    expect(isLinkVisible('offscreen-parent', 'child', new Set(['child']))).toBe(true);
    expect(isLinkVisible('parent', 'offscreen-child', new Set(['parent']))).toBe(true);
    expect(isLinkVisible('offscreen-parent', 'offscreen-child', new Set(['child']))).toBe(false);
  });
});
