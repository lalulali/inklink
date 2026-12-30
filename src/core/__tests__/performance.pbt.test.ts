import { createMarkdownParser } from '../parser/markdown-parser';
import { countNodes } from '../parser/tree-builder';

describe('Performance Stress Tests', () => {
  const parser = createMarkdownParser();

  test('Parsing and Serializing 1000+ nodes is within acceptable time', () => {
    // A wide 1001-node document avoids flaky recursive arbitrary generation
    // while still exercising the real parse/serialize hot path at scale.
    const markdown = ['# Root', ...Array.from({ length: 1000 }, (_, i) => `- Node ${i} with some content`)].join('\n');

    const startParse = performance.now();
    const root = parser.parse(markdown);
    const endParse = performance.now();

    const nodeCount = countNodes(root);
    expect(nodeCount).toBe(1001);

    const startSerialize = performance.now();
    const serialized = parser.serialize(root);
    const endSerialize = performance.now();

    const reParsed = parser.parse(serialized);
    expect(countNodes(reParsed)).toBe(1001);
    expect(endParse - startParse).toBeLessThan(500);
    expect(endSerialize - startSerialize).toBeLessThan(100);
  });
});
