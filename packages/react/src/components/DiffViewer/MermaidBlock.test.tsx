import React from 'react';
import { describe, expect, it, vi, beforeAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import MermaidBlock from './MermaidBlock';
import { MERMAID_MAX_SOURCE_CHARS, MERMAID_SECURE_KEYS } from '../../services/diagram-service';

vi.mock('../../context/ConfigContext', () => ({
  useResolvedTheme: () => 'light',
}));

// jsdom has no layout engine; give Mermaid's two geometry calls a fixed box.
beforeAll(() => {
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getBBox = () => ({ x: 0, y: 0, width: 100, height: 30 });
  proto.getComputedTextLength = () => 30;
});

// Audit payload: a fontFamily directive that opens a `:not(...)` rule matching every element.
const GLOBAL_CSS_PAYLOAD =
  '%%{init: {"fontFamily": "x;a{b} :not(&){background:green !important} c{d}"}}%%\nflowchart LR\n A --> B';

// Audit payload: a classDef that closes <style> and <svg> and opens a full-viewport overlay <div>.
const OVERLAY_PAYLOAD = [
  'stateDiagram-v2',
  ' classDef overlay fill:red</style></svg><div style="position:fixed;inset:0;z-index:2147483647;background:black;color:white">AUDIT OVERLAY</div><svg><style>a:b',
  ' [*] --> A:::overlay',
].join('\n');

function renderWithSentinel(code: string) {
  return render(
    <div>
      <button data-testid='sentinel' style={{ backgroundColor: 'rgb(1, 2, 3)' }}>
        UI sentinel
      </button>
      <MermaidBlock code={code} />
    </div>
  );
}

async function findDiagramImage(): Promise<HTMLImageElement> {
  return (await screen.findByRole('img', {}, { timeout: 15000 })) as HTMLImageElement;
}

describe('MermaidBlock isolation', () => {
  it('renders the diagram as an SVG data-URI image, never as document markup', async () => {
    renderWithSentinel('flowchart LR\n A --> B');
    const img = await findDiagramImage();
    expect(img.tagName).toBe('IMG');
    expect(img.src).toMatch(/^data:image\/svg\+xml;base64,/);
    const decoded = new TextDecoder().decode(
      Uint8Array.from(atob(img.src.split(',')[1]), c => c.charCodeAt(0))
    );
    expect(decoded).toContain('<svg');
    expect(document.querySelector('svg')).toBeNull();
    expect(document.querySelector('style')).toBeNull();
  }, 20000);

  it('exposes the default renderer accessibility metadata and successful source', async () => {
    const code =
      'flowchart LR\n accTitle: Deployment path\n accDescr: Build then publish.\n A --> B';
    renderWithSentinel(code);
    const image = await findDiagramImage();
    expect(image.alt).toBe('Deployment path');
    expect(document.getElementById(image.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Build then publish.'
    );
    expect(
      screen.getByText('Diagram source').closest('details')?.querySelector('pre')?.textContent
    ).toBe(code);
    expect(document.querySelector('svg, style')).toBeNull();
  }, 20000);

  it('keeps the global-selector CSS payload out of the application document', async () => {
    renderWithSentinel(GLOBAL_CSS_PAYLOAD);
    const img = await findDiagramImage();
    expect(img.src).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(document.querySelector('style')).toBeNull();
    const sentinel = screen.getByTestId('sentinel');
    expect(sentinel.style.backgroundColor).toBe('rgb(1, 2, 3)');
    expect(getComputedStyle(sentinel).backgroundColor).toBe('rgb(1, 2, 3)');
  }, 20000);

  it('keeps the overlay-div payload out of the application document', async () => {
    renderWithSentinel(OVERLAY_PAYLOAD);
    await waitFor(
      () => {
        expect(screen.queryByRole('img') ?? screen.queryByText(/Mermaid error/)).not.toBeNull();
      },
      { timeout: 15000 }
    );
    const escaped = [...document.querySelectorAll('div')].filter(
      div => div.textContent === 'AUDIT OVERLAY'
    );
    expect(escaped).toHaveLength(0);
    expect(
      document.querySelector('[style*="position:fixed"], [style*="position: fixed"]')
    ).toBeNull();
  }, 20000);

  it('removes its measurement container from the document after rendering', async () => {
    renderWithSentinel('flowchart LR\n A --> B');
    await findDiagramImage();
    expect(document.querySelectorAll('[data-mermaid-sandbox]')).toHaveLength(0);
    expect(document.querySelectorAll('[id^="dmermaid-"], [id^="mermaid-"]')).toHaveLength(0);
  }, 20000);

  it('ignores init directives that try to change secured configuration', async () => {
    const hostile = [
      '%%{init: {"securityLevel": "loose", "htmlLabels": true, "themeCSS": ".x{color:red}", "fontFamily": "monospace", "maxTextSize": 1}}%%',
      'flowchart LR',
      ' A --> B',
    ].join('\n');
    renderWithSentinel(hostile);
    await findDiagramImage();
    const mermaid = (await import('mermaid')).default;
    const config = mermaid.mermaidAPI.getConfig();
    expect(config.securityLevel).toBe('strict');
    expect(config.htmlLabels).toBe(false);
    expect(config.themeCSS).toBeUndefined();
    expect(config.fontFamily).not.toBe('monospace');
    expect(config.maxTextSize).toBe(MERMAID_MAX_SOURCE_CHARS);
    for (const key of ['securityLevel', 'themeCSS', 'fontFamily', 'htmlLabels', 'maxTextSize']) {
      expect(MERMAID_SECURE_KEYS).toContain(key);
    }
  }, 20000);

  it('refuses diagram source over the size limit with a contained message', async () => {
    const oversized = 'flowchart LR\n' + ' A --> B\n'.repeat(MERMAID_MAX_SOURCE_CHARS / 9 + 1);
    expect(oversized.length).toBeGreaterThan(MERMAID_MAX_SOURCE_CHARS);
    renderWithSentinel(oversized);
    const error = await screen.findByText(/Mermaid error/);
    expect(error.textContent).toMatch(/too large/i);
    expect(screen.queryByRole('img')).toBeNull();
  });
});
