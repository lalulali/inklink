/**
 * Stable content fingerprint for the renderer's measurement cache.
 * Must include the full text and block content, not just lengths, so same-length
 * edits invalidate stale widths/heights/display lines.
 */

import type { TreeNode } from '@/core/types/tree-node';

/** FNV-1a 32-bit hash, hex encoded. */
export function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

export function buildMeasureContentKey(node: TreeNode, imageState: string): string {
  const display = node.metadata?.displayContent ?? node.content ?? '';
  const codeBlocks = (node.metadata?.codeBlocks ?? []).map(
    (block) => `${block.expanded ? 1 : 0}:${hashString(block.code ?? '')}`
  );
  const quoteBlocks = (node.metadata?.quoteBlocks ?? []).map(
    (block) => `${block.expanded ? 1 : 0}:${hashString(block.text ?? '')}`
  );
  const tableBlocks = (node.metadata?.tableBlocks ?? []).map((block) => {
    const headers = (block.headers ?? []).join('\u0001');
    const rows = (block.rows ?? []).map((row) => row.join('\u0001')).join('\u0002');
    return `${block.expanded ? 1 : 0}:${hashString(`${headers}\u0003${rows}`)}`;
  });

  return [
    node.depth ?? 0,
    display.length,
    hashString(display),
    node.metadata?.image?.url ?? '',
    imageState,
    codeBlocks.join(','),
    quoteBlocks.join(','),
    tableBlocks.join(','),
    'v8',
  ].join('|');
}
