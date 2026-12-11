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

  it('use the toolbar height token', () => {
    expect(`${TOOLBAR_HEIGHT}px`).toBe(light['toolbar-height']);
  });
});
