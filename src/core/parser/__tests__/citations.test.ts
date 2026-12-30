/**
 * Tests for citation/footnote parsing
 */

import { extractFootnotes, parseCitationRefs } from '../citations';
import type { LineInfo } from '../tree-builder';

describe('extractFootnotes', () => {
  it('extracts footnote definitions and removes them from lines', () => {
    const lines: LineInfo[] = [
      { text: '# Heading', index: 0 },
      { text: '- Item with citation [1]', index: 1 },
      { text: '[^1]: This is the footnote text.', index: 2 },
      { text: '[^2]: Another footnote with a [link](http://example.com).', index: 3 },
    ];

    const { footnotes, cleanLines } = extractFootnotes(lines);

    expect(footnotes.size).toBe(2);
    expect(footnotes.get('1')?.text).toBe('This is the footnote text.');
    expect(footnotes.get('1')?.lineIndex).toBe(2);
    expect(footnotes.get('2')?.text).toBe('Another footnote with a [link](http://example.com).');
    expect(footnotes.get('2')?.link).toBe('http://example.com');
    expect(footnotes.get('2')?.linkLabel).toBe('link');

    expect(cleanLines.length).toBe(2);
    expect(cleanLines[0].text).toBe('# Heading');
    expect(cleanLines[1].text).toBe('- Item with citation [1]');
  });

  it('handles documents with no footnotes', () => {
    const lines: LineInfo[] = [
      { text: '# Heading', index: 0 },
      { text: '- Item', index: 1 },
    ];

    const { footnotes, cleanLines } = extractFootnotes(lines);
    expect(footnotes.size).toBe(0);
    expect(cleanLines.length).toBe(2);
  });

  it('handles multiple citations to the same footnote', () => {
    const lines: LineInfo[] = [
      { text: '- First [1]', index: 0 },
      { text: '- Second [1]', index: 1 },
      { text: '[^1]: Shared footnote.', index: 2 },
    ];

    const { footnotes, cleanLines } = extractFootnotes(lines);
    expect(footnotes.size).toBe(1);
    expect(cleanLines.length).toBe(2);
  });

  it('does not extract footnote definitions inside fenced code blocks', () => {
    const lines: LineInfo[] = [
      { text: '# Doc', index: 0 },
      { text: '```md', index: 1 },
      { text: '[^1]: literal code', index: 2 },
      { text: '```', index: 3 },
    ];

    const { footnotes, cleanLines } = extractFootnotes(lines);
    expect(footnotes.size).toBe(0);
    expect(cleanLines).toHaveLength(4);
  });

  it('keeps indented continuation lines and resolves links in multiline footnotes', () => {
    const lines: LineInfo[] = [
      { text: '- Node', index: 0 },
      { text: '[^1]: first line', index: 1 },
      { text: '    second line [doc](https://example.com)', index: 2 },
    ];

    const { footnotes, cleanLines } = extractFootnotes(lines);
    const note = footnotes.get('1');
    expect(note?.text).toBe('first line\nsecond line [doc](https://example.com)');
    expect(note?.link).toBe('https://example.com');
    expect(cleanLines).toHaveLength(1);
  });
});

describe('parseCitationRefs', () => {
  it('finds citation references in content', () => {
    const refs = parseCitationRefs('Some text with [1] and [2] citations.');
    expect(refs.length).toBe(2);
    expect(refs[0].id).toBe('1');
    expect(refs[1].id).toBe('2');
  });

  it('does not match markdown links as citations', () => {
    const refs = parseCitationRefs('Check [this link](http://example.com) out.');
    expect(refs.length).toBe(0);
  });

  it('does not match footnote definitions as citations', () => {
    const refs = parseCitationRefs('[^1]: This is a definition.');
    expect(refs.length).toBe(0);
  });

  it('handles multi-digit citation IDs', () => {
    const refs = parseCitationRefs('Text with [10] and [25].');
    expect(refs.length).toBe(2);
    expect(refs[0].id).toBe('10');
    expect(refs[1].id).toBe('25');
  });
});
