import { LAYOUT_CONFIG } from '../layout/layout-config';

export function getNoteBlockFontSize(depth: number): number {
  const scale = LAYOUT_CONFIG.BASE_SCALE;
  const base = depth === 0 ? 22 : depth === 1 ? 17 : depth === 2 ? 14 : 12;
  return base * scale;
}

export function getNoteBlockFontWeight(depth: number): string {
  if (depth === 0) return '600';
  if (depth === 1) return '500';
  return '400';
}

export function getNoteBlockLineHeight(depth: number): number {
  return getNoteBlockFontSize(depth) * 1.25;
}

export function getHeadingFontSize(level: number): number {
  const scale = LAYOUT_CONFIG.BASE_SCALE;
  // h1: 32, h2: 26, h3: 22, h4: 18, h5: 16, h6: 14 (scaled relative to base)
  const sizes = [0, 32, 26, 22, 18, 16, 14];
  return (sizes[level] || 14) * scale;
}

export function getHeadingLineHeight(level: number): number {
  const fontSize = getHeadingFontSize(level);
  // Larger headings need proportionally more line height to prevent overlap
  const multipliers = [0, 1.4, 1.35, 1.3, 1.3, 1.25, 1.25];
  return fontSize * (multipliers[level] || 1.25);
}

/**
 * Shared text wrapping logic to ensure layout and renderer produce identical results.
 * This is Markdown-aware to ensure links and formatting are treated as atomic units.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  fontWeight: string,
  measureFn: (txt: string, font: string) => number,
  fontFamily: string = 'Inter, sans-serif',
  literal: boolean = false
): string[] {
  if (text === undefined || text === null) return [''];

  // Pre-process: Handle <br> as newline and remove other blocks for measurement
  let processedText = text.replace(/<br\s*\/?>/gi, '\n');
  const cleanText = literal
    ? processedText
    : processedText.replace(/\[(codeblock|quoteblock|image|tableblock):\d+\]/g, '').trim();

  if (!cleanText && !processedText.includes('\n')) {
    return [];
  }

  const rawLines = processedText.split('\n');
  const wrapped: string[] = [];
  const font = `${fontWeight} ${fontSize}px ${fontFamily}`;

  // Atomic regex extended to handle HTML tags including <a href> and inline code
  const atomicRegex =
    /(`[^`]*`|\$.*?\$|==.*?==|\^.*?\^|~~.*?~~|~.*?~|\[[a-zA-Z0-9_-]+\](?!\()|!?\[(?:[^\[\]]|\[[^\[\]]*\])*\]\([^)]+\)|\*\*\*.*?\*\*\*|\*\*.*?\*\*|\*.*?\*|<a\b[^>]*>.*?<\/a>|<sub\b[^>]*>.*?<\/sub>|<sup\b[^>]*>.*?<\/sup>|<kbd\b[^>]*>.*?<\/kbd>|<mark\b[^>]*>.*?<\/mark>|<code>.*?<\/code>|<u\b[^>]*>.*?<\/u>|<span\b[^>]*>.*?<\/span>|<div\b[^>]*>.*?<\/div>|<p\b[^>]*>.*?<\/p>|<center\b[^>]*>.*?<\/center>|<h[1-6]\b[^>]*>.*?<\/h[1-6]>|<details\b[^>]*>.*?<\/details>|<li>.*?<\/li>|<ul>.*?<\/ul>|<ol>.*?<\/ol>|<em>.*?<\/em>|<i>.*?<\/i>|<strong>.*?<\/strong>|<b>.*?<\/b>|<img\b[^>]*>|<image\b[^>]*>)/gi;

  rawLines.forEach((rawLine) => {
    // Strip all internal placeholders (code, quote, image, table) for line counting.
    const line = literal
      ? rawLine
      : rawLine.replace(/\[(codeblock|quoteblock|image|tableblock):\d+\]/g, '').trimEnd();

    // Only skip if it was a placeholder line. If it was a natural blank line, keep it.
    if (!literal && !line && rawLine.match(/\[(codeblock|quoteblock|image|tableblock):\d+\]/))
      return;

    if (!line) {
      // Collapse consecutive blank lines
      if (wrapped.length > 0 && wrapped[wrapped.length - 1] === '') return;
      wrapped.push('');
      return;
    }

    // Split line into atomic blocks and whitespace-aware tokens - literal mode does simple split
    const parts = literal ? [line] : line.split(atomicRegex);
    const tokens: string[] = [];

    parts.forEach((part) => {
      if (!part) return;
      if (!literal && part.match(atomicRegex)) {
        tokens.push(part);
      } else {
        tokens.push(...part.split(/(\s+)/).filter(Boolean));
      }
    });

    let currentLine = '';
    let hasContentLine = wrapped.some((line) => line.length > 0);
    let activeMaxWidth = hasContentLine
      ? Math.max(1, maxWidth - LAYOUT_CONFIG.WRAP_INDENT)
      : maxWidth;
    tokens.forEach((token) => {
      if (!token) return;

      const testLine = currentLine + token;

      // For links, formatting, and HTML tags, measure the visible text only.
      let measureText = testLine;
      if (!literal) {
        measureText = measureText
          .replace(/(!?\[)(.*?)( \].*?\))/g, '$2') // Strip links to label
          .replace(/(\*\*\*|\*\*|\*|~~|==|\^|~|\$)/g, '') // Strip formatting
          .replace(/\[[ xX]\]/g, '☑ ') // Checkbox placeholder for width
          .replace(/<[^>]+>/g, ''); // Strip HTML tags for measurement
      }

      const testWidth = measureFn(measureText, font);

      if (testWidth > activeMaxWidth && currentLine) {
        wrapped.push(currentLine.trimEnd());
        currentLine = token;
        hasContentLine = true;
        activeMaxWidth = Math.max(1, maxWidth - LAYOUT_CONFIG.WRAP_INDENT);
      } else {
        currentLine = testLine;
      }
    });

    if (currentLine) {
      const visibleText = literal ? currentLine : currentLine.replace(/<[^>]+>/g, '').trim();
      const isPlaceholderOnly =
        !literal &&
        !visibleText &&
        currentLine.match(/\[(codeblock|quoteblock|image|tableblock):\d+\]/);
      const isIndicatorOnly = !literal && !visibleText && currentLine.match(/\[[ xX]\]/);

      if (visibleText || isIndicatorOnly || isPlaceholderOnly || literal) {
        wrapped.push(currentLine.trimEnd());
      } else if (line === '') {
        wrapped.push('');
      }
      // Structural tags like <ul> on their own line with no visible text are skipped in rich text mode
    }
  });

  // Trim leading/trailing blank lines from the result for a tighter fit
  while (wrapped.length > 0 && wrapped[0] === '') wrapped.shift();
  while (wrapped.length > 0 && wrapped[wrapped.length - 1] === '') wrapped.pop();

  return wrapped.length === 0 ? [''] : wrapped;
}

/**
 * Strips markdown and measures the visual width of a rich text line.
 */
export function measureRichTextWidth(
  line: string,
  fontSize: number,
  fontWeight: string,
  measureFn: (txt: string, font: string) => number
): number {
  if (!line) return 0;

  const segments = parseMarkdownLine(line);
  let totalWidth = 0;

  segments.forEach((seg) => {
    const font = `${seg.bold ? 'bold ' : fontWeight} ${seg.italic ? 'italic ' : ''}${fontSize}px Inter, sans-serif`;
    const textToMeasure = seg.checkbox ? '☑ ' : seg.text;
    totalWidth += measureFn(textToMeasure, font);
  });

  return totalWidth;
}

/**
 * Simple inline markdown parser for shared use in layout and renderer
 */
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, '\u00A0')
    .replace(/&amp;/g, '&');
}

export function parseMarkdownLine(line: string, citationIds?: Set<string>): {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strikethrough?: boolean;
  underline?: boolean;
  subscript?: boolean;
  superscript?: boolean;
  keyboard?: boolean;
  highlight?: boolean;
  link?: string;
  center?: boolean;
  details?: boolean;
  checkbox?: boolean;
  checked?: boolean;
  heading?: number;
  bullet?: boolean;
  math?: boolean;
  citation?: string;
}[] {
  const segments: any[] = [];
  line = decodeHtmlEntities(line);

  if (!line) {
    return [{ text: '\u00A0' }];
  }

  // Regex matches inline code first, then markers, then links/images, then HTML tags
  const regex =
    /(`[^`]*`|\$.*?\$|==.*?==|\^.*?\^|\[[ xX]\]|\*\*\*.*?\*\*\*|\*\*.*?\*\*|\*.*?\*|~~.*?~~|~.*?~|\[[a-zA-Z0-9_-]+\](?!\()|\[.*?\]\(.*?\)|<a\b[^>]*>.*?<\/a>|<sub\b[^>]*>.*?<\/sub>|<sup\b[^>]*>.*?<\/sup>|<kbd\b[^>]*>.*?<\/kbd>|<mark\b[^>]*>.*?<\/mark>|<code>.*?<\/code>|<u\b[^>]*>.*?<\/u>|<span\b[^>]*>.*?<\/span>|<div\b[^>]*>.*?<\/div>|<p\b[^>]*>.*?<\/p>|<center\b[^>]*>.*?<\/center>|<h[1-6]\b[^>]*>.*?<\/h[1-6]>|<details\b[^>]*>.*?<\/details>|<li>.*?<\/li>|<ul>.*?<\/ul>|<ol>.*?<\/ol>|<em>.*?<\/em>|<i>.*?<\/i>|<strong>.*?<\/strong>|<b>.*?<\/b>|<img\b[^>]*>|<image\b[^>]*>)/gi;
  const parts = line.split(regex);

  parts.forEach((part) => {
    if (!part) return;

    // Inline code: treat content as literal text, rendered monospace
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      segments.push({ text: part.slice(1, -1), keyboard: true });
    } else if (part.startsWith('$') && part.endsWith('$') && part.length >= 2) {
      const content = part.slice(1, -1);
      // Use lightweight Unicode math renderer
      const renderedMatch = renderMathToUnicode(content);
      // After symbol replacement, handle sub/sup within the math block
      const mathRegex = /(_[^{\s]|_\{.*?\}|\^[^{\s]|\^{.*?})/g;
      const mathParts = renderedMatch.split(mathRegex);
      mathParts.forEach((mPart) => {
        if (!mPart) return;
        if (mPart.startsWith('_')) {
          const sub = mPart.startsWith('_{') ? mPart.slice(2, -1) : mPart.slice(1);
          segments.push({ text: sub, subscript: true, math: true });
        } else if (mPart.startsWith('^')) {
          const sup = mPart.startsWith('^{') ? mPart.slice(2, -1) : mPart.slice(1);
          segments.push({ text: sup, superscript: true, math: true });
        } else {
          segments.push({ text: mPart, math: true });
        }
      });
    } else if ((part.startsWith('[') || part.startsWith('![')) && part.includes('](')) {
      const isImage = part.startsWith('!');
      const lastClosingBracket = part.lastIndexOf(']');
      const title = part.substring(isImage ? 2 : 1, lastClosingBracket);
      const urlPart = part.substring(lastClosingBracket + 1);
      const url = urlPart.substring(1, urlPart.length - 1);

      if (isImage) {
        segments.push({ text: `!${title}`, link: url });
      } else {
        const innerSegments = parseMarkdownLine(title, citationIds);
        innerSegments.forEach((s) => segments.push({ ...s, link: url }));
      }
    } else if (part.startsWith('***') && part.endsWith('***')) {
      const innerSegments = parseMarkdownLine(part.slice(3, -3), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, bold: true, italic: true }));
    } else if (part.startsWith('**') && part.endsWith('**')) {
      const innerSegments = parseMarkdownLine(part.slice(2, -2), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, bold: true }));
    } else if (part.startsWith('*') && part.endsWith('*')) {
      const innerSegments = parseMarkdownLine(part.slice(1, -1), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, italic: true }));
    } else if (part.startsWith('~~') && part.endsWith('~~')) {
      const innerSegments = parseMarkdownLine(part.slice(2, -2), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, strikethrough: true }));
    } else if (part.startsWith('~') && part.endsWith('~')) {
      segments.push({ text: part.slice(1, -1), subscript: true });
    } else if (part.startsWith('^') && part.endsWith('^')) {
      segments.push({ text: part.slice(1, -1), superscript: true });
    } else if (part.startsWith('==') && part.endsWith('==')) {
      const innerSegments = parseMarkdownLine(part.slice(2, -2), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, highlight: true }));
    } else if (/^<a\b[^>]*href=["'](.*?)["'][^>]*>(.*?)<\/a>$/i.test(part)) {
      const match = part.match(/^<a\b[^>]*href=["'](.*?)["'][^>]*>(.*?)<\/a>$/i);
      const url = match ? match[1] : '';
      const text = match ? match[2] : '';
      const innerSegments = parseMarkdownLine(text, citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, link: url }));
    } else if (/^<sub\b[^>]*>(.*?)<\/sub>$/i.test(part)) {
      const innerSegments = parseMarkdownLine(part.replace(/^<sub\b[^>]*>(.*?)<\/sub>$/i, '$1'), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, subscript: true }));
    } else if (/^<sup\b[^>]*>(.*?)<\/sup>$/i.test(part)) {
      const innerSegments = parseMarkdownLine(part.replace(/^<sup\b[^>]*>(.*?)<\/sup>$/i, '$1'), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, superscript: true }));
    } else if (/^<kbd\b[^>]*>(.*?)<\/kbd>$/i.test(part)) {
      segments.push({ text: part.replace(/^<kbd\b[^>]*>(.*?)<\/kbd>$/i, '$1'), keyboard: true });
    } else if (/^<code\b[^>]*>(.*?)<\/code>$/i.test(part)) {
      segments.push({ text: part.replace(/^<code\b[^>]*>(.*?)<\/code>$/i, '$1'), keyboard: true });
    } else if (/^<mark\b[^>]*>(.*?)<\/mark>$/i.test(part)) {
      const innerSegments = parseMarkdownLine(part.replace(/^<mark\b[^>]*>(.*?)<\/mark>$/i, '$1'), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, highlight: true }));
    } else if (/^<u\b[^>]*>(.*?)<\/u>$/i.test(part)) {
      const innerSegments = parseMarkdownLine(part.replace(/^<u\b[^>]*>(.*?)<\/u>$/i, '$1'), citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, underline: true }));
    } else if (/^<center\b[^>]*>(.*?)<\/center>$/i.test(part)) {
      const innerSegments = parseMarkdownLine(
        part.replace(/^<center\b[^>]*>(.*?)<\/center>$/i, '$1'),
        citationIds
      );
      innerSegments.forEach((s) => segments.push({ ...s, center: true }));
    } else if (/^<h([1-6])\b[^>]*>(.*?)<\/h\1>$/i.test(part)) {
      const match = part.match(/^<h([1-6])\b[^>]*>(.*?)<\/h\1>$/i);
      const level = parseInt(match![1]);
      const text = match![2];
      const innerSegments = parseMarkdownLine(text, citationIds);
      innerSegments.forEach((s) => segments.push({ ...s, heading: level }));
    } else if (/^<details\b[^>]*>(.*?)<\/details>$/i.test(part)) {
      // For details, we might just show the primary content or a "Spoiler" tag for now
      // Advanced implementation would require a custom nested block
      segments.push({
        text: part.replace(
          /^<details\b[^>]*>(?:<summary\b[^>]*>(.*?)<\/summary>)?.*?<\/details>$/i,
          (_, p1) => p1 || 'Details'
        ),
        details: true,
      });
    } else if (/^<(ul|ol|li)\b[^>]*>(.*?)<\/\1>$/i.test(part)) {
      const match = part.match(/^<(ul|ol|li)\b[^>]*>(.*?)<\/\1>$/i);
      const tag = match ? match[1].toLowerCase() : '';
      const text = match ? match[2] : '';

      if (tag === 'li') {
        segments.push({ text: ' • ', bullet: true });
        const innerSegments = parseMarkdownLine(text, citationIds);
        segments.push(...innerSegments);
      } else {
        const innerSegments = parseMarkdownLine(text, citationIds);
        segments.push(...innerSegments);
      }
    } else if (/^<\/?(ul|ol)\b[^>]*>$/i.test(part)) {
      // Strip standalone open/close tags for ul/ol that appear on their own lines
      segments.push({ text: '' });
    } else if (/<(span|div|p|em|i|strong|b)\b[^>]*>(.*?)<\/\1>/i.test(part)) {
      const match = part.match(/<(span|div|p|em|i|strong|b)\b[^>]*>(.*?)<\/\1>/i);
      const tag = match ? match[1].toLowerCase() : '';
      const text = match ? match[2] : '';
      const isBold = tag === 'strong' || tag === 'b';
      const isItalic = tag === 'em' || tag === 'i';
      const innerSegments = parseMarkdownLine(text, citationIds);
      innerSegments.forEach((s) => {
        segments.push({
          ...s,
          bold: s.bold || isBold,
          italic: s.italic || isItalic,
        });
      });
    } else if (/^<(img|image)\b[^>]*\/?>$/i.test(part)) {
      // Stray image tag not caught by tree-builder (e.g. malformed or nested in ways we didn't extract)
      segments.push({ text: '' });
    } else if (part.match(/^\[([ xX])\]$/)) {
      const match = part.match(/^\[([ xX])\]$/);
      segments.push({ text: '', checkbox: true, checked: match![1].toLowerCase() === 'x' });
    } else if (part.match(/^\[[a-zA-Z0-9_-]+\]$/)) {
      // Citation reference [N] — not a markdown link (no parentheses)
      // Extract ID by stripping brackets (no capturing group available)
      const citationId = part.slice(1, -1);
      if (!citationIds || citationIds.has(citationId)) {
        segments.push({ text: part, citation: citationId });
      } else {
        segments.push({ text: part });
      }
    } else {
      segments.push({ text: part });
    }
  });

  return segments;
}

/**
 * Lightweight LaTeX to Unicode mapping for common mathematical symbols.
 * This provides fast, zero-dependency rendering for high-performance mind maps.
 */
function renderMathToUnicode(latex: string): string {
  if (!latex) return '';

  const symbolMap: Record<string, string> = {
    // Basic Operators & Relations
    '\\\\neq': '≠',
    '\\\\pm': '±',
    '\\\\approx': '≈',
    '\\\\infty': '∞',
    '\\\\sum': '∑',
    '\\\\prod': '∏',
    '\\\\int': '∫',
    '\\\\le': '≤',
    '\\\\leq': '≤',
    '\\\\ge': '≥',
    '\\\\geq': '≥',
    '\\\\times': '×',
    '\\\\div': '÷',
    '\\\\cdot': '·',
    '\\\\mp': '∓',
    '\\\\oplus': '⊕',
    '\\\\otimes': '⊗',
    '\\\\deg': '°',
    '\\\\perp': '⊥',
    '\\\\parallel': '∥',
    '\\\\cong': '≅',
    '\\\\equiv': '≡',
    '\\\\sim': '∼',
    '\\\\propto': '∝',
    '\\\\in': '∈',
    '\\\\notin': '∉',
    '\\\\subset': '⊂',
    '\\\\supset': '⊃',
    '\\\\forall': '∀',
    '\\\\exists': '∃',
    '\\\\nabla': '∇',
    '\\\\partial': '∂',
    '\\\\to': '→',
    '\\\\Rightarrow': '⇒',
    '\\\\rightarrow': '→',
    '\\\\gets': '←',
    '\\\\leftarrow': '←',
    '\\\\leftrightarrow': '↔',

    // Greek Letters (Lowercase)
    '\\\\alpha': 'α',
    '\\\\beta': 'β',
    '\\\\gamma': 'γ',
    '\\\\delta': 'δ',
    '\\\\epsilon': 'ε',
    '\\\\zeta': 'ζ',
    '\\\\eta': 'η',
    '\\\\theta': 'θ',
    '\\\\iota': 'ι',
    '\\\\kappa': 'κ',
    '\\\\lambda': 'λ',
    '\\\\mu': 'μ',
    '\\\\nu': 'ν',
    '\\\\xi': 'ξ',
    '\\\\pi': 'π',
    '\\\\rho': 'ρ',
    '\\\\sigma': 'σ',
    '\\\\tau': 'τ',
    '\\\\phi': 'φ',
    '\\\\chi': 'χ',
    '\\\\psi': 'ψ',
    '\\\\omega': 'ω',

    // Greek Letters (Uppercase)
    '\\\\Gamma': 'Γ',
    '\\\\Delta': 'Δ',
    '\\\\Theta': 'Θ',
    '\\\\Lambda': 'Λ',
    '\\\\Pi': 'Π',
    '\\\\Sigma': 'Σ',
    '\\\\Phi': 'Φ',
    '\\\\Psi': 'Ψ',
    '\\\\Omega': 'Ω',
  };

  let result = latex;

  // Replace standard symbols
  Object.entries(symbolMap).forEach(([cmd, unicode]) => {
    const regex = new RegExp(cmd + '(?![a-zA-Z])', 'g');
    result = result.replace(regex, unicode);
  });

  // Handle \sqrt{x} -> √(x) - Regex literals need only \\ to match a literal \
  result = result.replace(/\\sqrt\{([^}]+)\}/g, '√($1)');
  result = result.replace(/\\sqrt\s+([a-zA-Z0-9])/g, '√$1');

  // Handle \frac{a}{b} -> (a/b)
  result = result.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1/$2)');

  return result;
}
