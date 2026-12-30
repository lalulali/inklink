import { buildMeasureContentKey, hashString } from '../measurement-cache-key';
import type { TreeNode } from '@/core/types/tree-node';

function makeNode(content: string): TreeNode {
  return {
    id: 'node-1',
    content,
    depth: 1,
    children: [],
    parent: null,
    collapsed: false,
    color: '',
    metadata: {
      x: 0,
      y: 0,
      width: 100,
      height: 30,
      visible: true,
      highlighted: false,
      displayContent: content,
    },
  };
}

describe('buildMeasureContentKey', () => {
  it('changes when text changes but length stays the same', () => {
    const alpha = buildMeasureContentKey(makeNode('Alpha'), 'none');
    const gamma = buildMeasureContentKey(makeNode('Gamma'), 'none');
    expect(alpha).not.toBe(gamma);
  });

  it('is stable for unchanged content', () => {
    expect(buildMeasureContentKey(makeNode('Alpha'), 'none'))
      .toBe(buildMeasureContentKey(makeNode('Alpha'), 'none'));
  });

  it('changes when note-block content changes at the same length', () => {
    const first = makeNode('Node');
    first.metadata.codeBlocks = [{ language: '', code: 'abc', expanded: true }];
    const second = makeNode('Node');
    second.metadata.codeBlocks = [{ language: '', code: 'xyz', expanded: true }];
    expect(buildMeasureContentKey(first, 'none')).not.toBe(buildMeasureContentKey(second, 'none'));
  });

  it('produces a compact deterministic hash', () => {
    expect(hashString('same')).toBe(hashString('same'));
    expect(hashString('same')).not.toBe(hashString('SAME'));
  });
});
