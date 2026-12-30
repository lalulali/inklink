
import { createMarkdownParser } from '../markdown-parser';

describe('MarkdownParser Node Initiator Rules', () => {
    const parser = createMarkdownParser();

    test('should only create nodes from headers and list markers', () => {
        const markdown = `- Constraint: Min. External Threshold.
        Logic: Total Payable - Internal Credit >= Rp10.000.
        If the remaining "External Outstanding" is < Rp10.000, the system must either:
        Force the user to pay 100% via Internal (if they have enough balance).
        Disable the "Partial Internal" option for that transaction.`;

        const root = parser.parse(markdown);
        
        // This confirms that all subsequent text is part of the same node
        expect(root.content).toContain('Constraint: Min. External Threshold.');
        expect(root.content).toContain('Logic: Total Payable - Internal Credit >= Rp10.000.');
        expect(root.content).toContain('Disable the "Partial Internal" option for that transaction.');
        expect(root.children.length).toBe(0);
    });

    test('should correctly build hierarchy when markers are present', () => {
        const markdown = `# Root
- Item 1
  Text for 1
  - Item 1.1
    Text for 1.1
- Item 2
  Text for 2`;

        const root = parser.parse(markdown);
        expect(root.content).toBe('Root');
        expect(root.children.length).toBe(2);
        
        const item1 = root.children[0];
        expect(item1.content).toBe('Item 1\nText for 1');
        expect(item1.children.length).toBe(1);
        
        const item11 = item1.children[0];
        expect(item11.content).toBe('Item 1.1\nText for 1.1');
        
        const item2 = root.children[1];
        expect(item2.content).toBe('Item 2\nText for 2');
    });

    test('should round-trip multiline content correctly with markers', () => {
        const markdown = `# Root
- Item 1
  with continuation
  - Nested
    more text`;

        const root = parser.parse(markdown);
        const serialized = parser.serialize(root);
        
        const reParsed = parser.parse(serialized);
        expect(reParsed.content).toBe('Root');
        expect(reParsed.children[0].content).toBe('Item 1\nwith continuation');
        expect(reParsed.children[0].children.length).toBe(1);
        expect(reParsed.children[0].children[0].content).toBe('Nested\nmore text');
    });
});

describe('Citation (footnote) round-trip', () => {
    const parser = createMarkdownParser();

    test('footnote definitions survive serialize (auto-save round-trip)', () => {
        const markdown = `# Doc
- Node with reference [1] here

[^1]: [file.md](file:///tmp/file.md#L5-L7) & some note.`;

        const root = parser.parse(markdown);
        // Footnotes are stripped from the tree but attached as metadata
        expect(root.metadata.citations).toHaveLength(1);
        const allContent: string[] = [];
        const walk = (n: any) => { allContent.push(n.content); n.children.forEach(walk); };
        walk(root);
        expect(allContent.join('\n')).not.toContain('[^1]:');

        const serialized = parser.serialize(root);
        // serialize must re-append them, or auto-save wipes citations on restart
        expect(serialized).toContain('[^1]: [file.md](file:///tmp/file.md#L5-L7) & some note.');
        expect(serialized).toContain('- Node with reference [1] here');

        // Re-parse of the serialized form must recover the citation metadata
        const reParsed = parser.parse(serialized);
        expect(reParsed.metadata.citations).toHaveLength(1);
        expect(reParsed.metadata.citations![0].id).toBe('1');
        expect(reParsed.metadata.citations![0].link).toBe('file:///tmp/file.md#L5-L7');
    });

    test('multiple footnotes keep their ids and order', () => {
        const markdown = `# Doc
- A [2] and B [1]

[^2]: Second.
[^1]: First.`;

        const root = parser.parse(markdown);
        const serialized = parser.serialize(root);
        const reParsed = parser.parse(serialized);

        expect(reParsed.metadata.citations!.map(c => c.id)).toEqual(['2', '1']);
    });

    test('documents without footnotes serialize unchanged', () => {
        const markdown = `# Doc
- Plain node`;
        const root = parser.parse(markdown);
        expect(root.metadata.citations).toHaveLength(0);
        expect(parser.serialize(root)).not.toContain('[^');
    });

    test('source lines stay aligned after footnote extraction', () => {
        const markdown = `[^1]: note
# Root
- Child`;
        const root = parser.parse(markdown);
        expect(root.metadata.citations).toHaveLength(1);
        expect(root.metadata.sourceLine).toBe(1);
        expect(root.children[0].metadata.sourceLine).toBe(2);
    });

    test('fenced footnote-like text stays in the code block', () => {
        const markdown = `# Root
- Child
  \`\`\`md
  [^1]: literal code
  \`\`\``;
        const root = parser.parse(markdown);
        expect(root.metadata.citations).toHaveLength(0);
        expect(root.children[0].metadata.codeBlocks?.[0].code).toContain('[^1]: literal code');
    });

    test('blank separator lines are not appended to node content', () => {
        const markdown = `# Root


- A

- B

`;
        const root = parser.parse(markdown);
        expect(root.children[0].content).toBe('A');
        expect(root.children[1].content).toBe('B');
        expect(root.children[0].content).not.toContain('\n');
    });
});
