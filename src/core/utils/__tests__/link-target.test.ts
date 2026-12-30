import { parseLineFragment, stripLineReference, toZeroBasedLine } from '../../../../vscode-extension/src/link-target';

describe('VS Code link-target parsing', () => {
  it('parses single and range line fragments', () => {
    expect(parseLineFragment('L5')).toBe(5);
    expect(parseLineFragment('L5-L7')).toBe(5);
    expect(parseLineFragment('L5-7')).toBe(5);
    expect(parseLineFragment('not-a-line')).toBeUndefined();
  });

  it('strips the full range suffix from relative paths', () => {
    expect(stripLineReference('/tmp/file.md#L5-L7')).toEqual({ target: '/tmp/file.md', line: 5 });
    expect(stripLineReference('../doc.md#L29')).toEqual({ target: '../doc.md', line: 29 });
    expect(stripLineReference('../doc.md')).toEqual({ target: '../doc.md' });
  });

  it('converts 1-based line numbers to clamped 0-based positions', () => {
    expect(toZeroBasedLine(5, 10)).toBe(4);
    expect(toZeroBasedLine(1, 10)).toBe(0);
    expect(toZeroBasedLine(99, 10)).toBe(9);
    expect(toZeroBasedLine(undefined, 10)).toBeUndefined();
    expect(toZeroBasedLine(5, 0)).toBeUndefined();
  });
});
