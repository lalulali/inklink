/**
 * Pure link-target parsing helpers for VS Code file links.
 * Keeps line references 1-based on the wire (matching Markdown/Markdown #L syntax)
 * and converts to VS Code's 0-based positions only when revealing.
 */

export interface StrippedLineReference {
  target: string;
  line?: number;
}

/** Parse a URI fragment like "L5" or "L5-L7" into a 1-based start line. */
export function parseLineFragment(fragment: string): number | undefined {
  const match = fragment.match(/^L(\d+)(?:-L?(\d+))?$/i);
  if (!match) return undefined;
  const line = parseInt(match[1], 10);
  return Number.isFinite(line) && line > 0 ? line : undefined;
}

/** Strip a #L5 or #L5-L7 suffix from a path/URL, returning the 1-based start line. */
export function stripLineReference(input: string): StrippedLineReference {
  const match = input.match(/#L(\d+)(?:-L?(\d+))?/i);
  if (!match || match.index === undefined) return { target: input };
  const target = input.slice(0, match.index) + input.slice(match.index + match[0].length);
  const line = parseInt(match[1], 10);
  return { target, line: Number.isFinite(line) && line > 0 ? line : undefined };
}

/** Convert a 1-based line number to a clamped 0-based document line index. */
export function toZeroBasedLine(line: number | undefined, lineCount: number): number | undefined {
  if (line === undefined || lineCount <= 0) return undefined;
  return Math.min(Math.max(line - 1, 0), lineCount - 1);
}
