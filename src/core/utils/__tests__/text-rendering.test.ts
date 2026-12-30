import { parseMarkdownLine, wrapText } from '../text-rendering';

describe('markdown links vs citation tokens', () => {
  it('parses a single-word markdown link as a link, not a citation', () => {
    const segments = parseMarkdownLine('[link](https://example.com)', new Set(['1']));
    expect(segments.some((s) => s.link === 'https://example.com' && s.text === 'link')).toBe(true);
    expect(segments.some((s) => s.citation)).toBe(false);
  });

  it('does not treat a bracketed word as a citation when no matching footnote exists', () => {
    const segments = parseMarkdownLine('See [TODO] here', new Set(['1']));
    expect(segments.some((s) => s.citation)).toBe(false);
    expect(segments.map((s) => s.text).join('')).toContain('[TODO]');
  });

  it('marks a citation only when its definition exists', () => {
    const segments = parseMarkdownLine('See [1] here', new Set(['1']));
    expect(segments.some((s) => s.citation === '1')).toBe(true);
  });
});

describe('hanging-indent wrapping', () => {
  const measure = (text: string) => text.length * 10;

  it('reserves indent space for wrapped continuation lines', () => {
    const lines = wrapText('aaaa bbbb cccc dddd eeee ffff', 100, 10, 'normal', measure);
    expect(lines.length).toBeGreaterThan(1);
    for (let i = 1; i < lines.length; i++) {
      // 100px max line minus the 12px hanging indent = 88px available.
      expect(measure(lines[i])).toBeLessThanOrEqual(88);
    }
  });
});
