import { WebExportManager } from '../web-export-manager';

describe('WebExportManager.restoreHiddenNodes', () => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  it('restores culled links alongside hidden nodes for export', () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    const node = document.createElementNS(SVG_NS, 'g');
    node.setAttribute('class', 'node');
    node.style.display = 'none';
    node.style.visibility = 'hidden';

    const link = document.createElementNS(SVG_NS, 'path');
    link.setAttribute('class', 'link');
    link.style.display = 'none';
    link.style.visibility = 'hidden';
    link.style.strokeOpacity = '0';

    svg.appendChild(node);
    svg.appendChild(link);

    const manager = new WebExportManager();
    (manager as any).restoreHiddenNodes(svg);

    expect(node.style.display).toBe('');
    expect(node.style.visibility).toBe('visible');
    expect(link.style.display).toBe('');
    expect(link.style.visibility).toBe('visible');
    expect(link.style.strokeOpacity).toBe('0.55');
  });
});
