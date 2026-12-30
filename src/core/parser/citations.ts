/**
 * Feature: Citation / Footnote Parsing
 * Purpose: Extracts footnote definitions and parses citation references
 * Dependencies: None (core module)
 */

import type { LineInfo } from './tree-builder';

/**
 * A footnote definition extracted from the markdown
 */
export interface FootnoteDefinition {
  /** The footnote ID (e.g., "1" for [^1]) */
  id: string;
  /** The raw text content of the footnote */
  text: string;
  /** The 0-based line index where the definition appears */
  lineIndex: number;
  /** If the footnote contains a markdown link, the URL/path */
  link?: string;
  /** If the footnote contains a markdown link, the link label */
  linkLabel?: string;
}

/**
 * Result of extracting footnotes from a set of lines
 */
export interface FootnoteExtractionResult {
  /** Map of footnote ID → definition */
  footnotes: Map<string, FootnoteDefinition>;
  /** Lines with footnote definitions removed */
  cleanLines: LineInfo[];
}

/**
 * Matches footnote definition lines: [^id]: content
 * Allows up to 3 leading spaces, per common Markdown footnote style.
 * The ID can contain any characters except ]
 */
const FOOTNOTE_DEF_RE = /^[ \t]{0,3}\[\^([^\]]+)\]:\s*(.*)$/;

/**
 * Matches markdown links in text: [label](url)
 */
const MARKDOWN_LINK_RE = /\[([^\]]*)\]\(([^)]+)\)/;

/**
 * Matches citation references in text: [N] where N is alphanumeric
 * Does NOT match markdown links (which have parentheses) or footnote definitions (which start with ^)
 */
const CITATION_REF_RE = /\[([a-zA-Z0-9_-]+)\]/g;

/**
 * Extracts footnote definitions from an array of lines and returns
 * the cleaned lines (with footnote definitions removed) plus a map
 * of all extracted footnotes.
 */
export function extractFootnotes(lines: LineInfo[]): FootnoteExtractionResult {
  const footnotes = new Map<string, FootnoteDefinition>();
  const cleanLines: LineInfo[] = [];
  let inFence = false;
  let current: FootnoteDefinition | null = null;

  for (const line of lines) {
    const trimmedStart = line.text.trimStart();

    // Fenced code blocks are literal content: never extract footnotes from them.
    if (trimmedStart.startsWith('```')) {
      inFence = !inFence;
      current = null;
      cleanLines.push(line);
      continue;
    }

    if (!inFence) {
      const match = line.text.match(FOOTNOTE_DEF_RE);
      if (match) {
        const id = match[1];
        const text = match[2].trim();

        current = {
          id,
          text,
          lineIndex: line.index,
        };
        footnotes.set(id, current);
        // Skip this line — it should not become a mindmap node
        continue;
      }

      // Indented continuation lines (4 spaces or a tab) belong to the current footnote.
      if (current && /^(?: {4}|\t)/.test(line.text) && line.text.trim().length > 0) {
        current.text += '\n' + line.text.replace(/^(?: {4}|\t)/, '');
        continue;
      }
    }

    current = null;
    cleanLines.push(line);
  }

  // Resolve the primary link after continuation lines have been collected.
  for (const definition of footnotes.values()) {
    const linkMatch = definition.text.match(MARKDOWN_LINK_RE);
    if (linkMatch) {
      definition.link = linkMatch[2];
      definition.linkLabel = linkMatch[1];
    }
  }

  return { footnotes, cleanLines };
}

/**
 * Parses citation references from a string of content.
 * Returns an array of citation references found in the text.
 *
 * Note: This is a lightweight scan. The actual segment parsing for rendering
 * is handled by parseMarkdownLine in text-rendering.ts.
 */
export function parseCitationRefs(content: string): { id: string; index: number; length: number }[] {
  const refs: { id: string; index: number; length: number }[] = [];
  const regex = new RegExp(CITATION_REF_RE.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    // Skip if this looks like a markdown link ref [text](url) — the next char would be (
    const nextChar = content[match.index + match[0].length];
    if (nextChar === '(') continue;

    refs.push({
      id: match[1],
      index: match.index,
      length: match[0].length,
    });
  }

  return refs;
}

/**
 * Resolves a citation reference to its footnote definition.
 * Returns the definition or undefined if not found.
 */
export function resolveCitation(
  refs: { id: string; index: number; length: number }[],
  footnotes: Map<string, FootnoteDefinition>
): { ref: { id: string; index: number; length: number }; definition: FootnoteDefinition | undefined } {
  // The refs are already parsed; this is a helper for external use
  const ref = refs[0];
  if (!ref) return { ref: { id: '', index: 0, length: 0 }, definition: undefined };
  return { ref, definition: footnotes.get(ref.id) };
}
