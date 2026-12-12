import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHROME_PALETTE, TOOLBAR_HEIGHT } from './window-chrome';

// The native title bar and window background are painted before the
// renderer loads, so main keeps copies of a few review stylesheet tokens.
// This test keeps those copies equal to the stylesheet.

const css = readFileSync(resolve(__dirname, '../../packages/react/src/styles.css'), 'utf8');

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in styles.css`);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...body.matchAll(/--sr-([a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim().toLowerCase(),
    ])
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const light = tokens('.self-review');
const dark = { ...light, ...tokens('.self-review.dark') };

describe('native chrome constants', () => {
  it.each([
    ['light', CHROME_PALETTE.light, light],
    ['dark', CHROME_PALETTE.dark, dark],
  ] as const)('match the %s window and label tokens', (_theme, palette, sheet) => {
    expect(palette.background.toLowerCase()).toBe(sheet.window);
    expect(palette.symbol.toLowerCase()).toBe(sheet.label);
  });

  // Window controls are non-text UI, so WCAG asks for 3:1 against the title bar.
  it.each([
    ['light', CHROME_PALETTE.light],
    ['dark', CHROME_PALETTE.dark],
  ] as const)('draw %s window controls with at least 3:1 contrast', (_theme, palette) => {
    expect(contrast(palette.symbol, palette.background)).toBeGreaterThanOrEqual(3);
  });

  it('use the toolbar height token', () => {
    expect(`${TOOLBAR_HEIGHT}px`).toBe(light['toolbar-height']);
  });
});
