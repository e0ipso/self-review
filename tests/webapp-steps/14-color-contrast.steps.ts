/**
 * Webapp step definitions for Feature 14: Color contrast.
 *
 * The jsdom axe tests disable `color-contrast` because jsdom computes no
 * layout or colors, so this rule runs here, in a real browser.
 */
import { expect, type Locator } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { launchWebapp, getPage, triggerCommentIcon } from './app';

const { Given, When, Then } = createBdd();

Given('the webapp is loaded for a contrast check with {string}', async ({}, query: string) => {
  await launchWebapp(Object.fromEntries(new URLSearchParams(query)));
});

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Parses a computed color. An unknown format fails the test instead of reading as black. */
function parseColor(color: string): Rgba {
  const rgb = color.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
  if (rgb) {
    const [r, g, b] = rgb.slice(1, 4).map(Number);
    return { r, g, b, a: rgb[4] === undefined ? 1 : Number(rgb[4]) };
  }
  const srgb = color.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/);
  if (srgb) {
    const [r, g, b] = srgb.slice(1, 4).map(channel => Number(channel) * 255);
    return { r, g, b, a: srgb[4] === undefined ? 1 : Number(srgb[4]) };
  }
  throw new Error(`Unsupported computed color: ${color}`);
}

/** Paints `top` over the opaque `bottom`. */
function over(top: Rgba, bottom: Rgba): Rgba {
  const mix = (front: number, back: number) => front * top.a + back * (1 - top.a);
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

/** Composites paint layers, listed from the top down, over the white browser canvas. */
function composite(layers: string[]): Rgba {
  return layers
    .map(parseColor)
    .reverse()
    .reduce((bottom, top) => over(top, bottom), { r: 255, g: 255, b: 255, a: 1 });
}

/** WCAG 2 contrast ratio of two opaque colors. */
function contrast(first: Rgba, second: Rgba): number {
  const luminance = ({ r, g, b }: Rgba) => {
    const [red, green, blue] = [r, g, b].map(channel => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

interface Paint {
  /** The paint under the element, from the top down, ending at the first opaque layer. */
  backdrop: string[];
  fill: string;
  border: string;
  borderWidth: string;
  outlineStyle: string;
  outlineWidth: string;
  outlineColor: string;
}

/**
 * Reads an element's own paint and the paint under it. The walk collects each
 * ancestor's background and, over it, the tint layer of a Liquid Glass
 * surface, which is a sibling of the content rather than an ancestor.
 * Playwright runs this in the page, so it must stay self-contained.
 */
function readPaint(element: Element): Paint {
  const backdrop: string[] = [];
  for (let node = element.parentElement; node; node = node.parentElement) {
    const tint = [...node.children].find(child => child.classList.contains('liquid-glass-tint'));
    if (tint) backdrop.push(getComputedStyle(tint).backgroundColor);
    const background = getComputedStyle(node).backgroundColor;
    backdrop.push(background);
    if (background.startsWith('rgb(')) break;
  }
  const style = getComputedStyle(element);
  return {
    backdrop,
    fill: style.backgroundColor,
    border: style.borderTopColor,
    borderWidth: style.borderTopWidth,
    outlineStyle: style.outlineStyle,
    outlineWidth: style.outlineWidth,
    outlineColor: style.outlineColor,
  };
}

interface FieldParts {
  /** The box with the field's fill, border and focus outline. */
  box: Locator;
  /** The focusable element that shows the placeholder. */
  input: Locator;
  /** A leading icon, when the field has one. */
  icon?: Locator;
}

/**
 * Checks that a text field is identifiable. It passes when (a) its border
 * reaches 3:1 against the backdrop and the fill, (b) its fill reaches 3:1
 * against the backdrop, or (c) its leading icon or placeholder reaches AA text
 * contrast (4.5:1) on the fill and its 2 px focus outline reaches 3:1 against
 * the backdrop. Translucent colors are composited over the paint under them.
 * The input must have keyboard focus.
 */
async function expectIdentifiableField({ box, input, icon }: FieldParts): Promise<void> {
  const paint = await box.evaluate(readPaint);
  const backdrop = composite(paint.backdrop);
  const fill = over(parseColor(paint.fill), backdrop);
  const border = over(parseColor(paint.border), fill);
  const hasBorder = parseFloat(paint.borderWidth) > 0 && parseColor(paint.border).a > 0;
  const borderRatios = [contrast(border, backdrop), contrast(border, fill)];
  const fillRatio = contrast(fill, backdrop);

  const placeholder = await input.evaluate(
    element => getComputedStyle(element, '::placeholder').webkitTextFillColor
  );
  const iconColor = icon ? await icon.evaluate(element => getComputedStyle(element).color) : null;
  const textRatios = [placeholder, iconColor]
    .filter((color): color is string => color !== null)
    .map(color => contrast(over(parseColor(color), fill), fill));
  const outline = over(parseColor(paint.outlineColor), backdrop);
  const outlineRatio = contrast(outline, backdrop);

  const rules = {
    border: hasBorder && Math.min(...borderRatios) >= 3,
    fill: fillRatio >= 3,
    textAndFocus:
      Math.max(...textRatios) >= 4.5 &&
      paint.outlineStyle === 'solid' &&
      paint.outlineWidth === '2px' &&
      outlineRatio >= 3,
  };
  expect(
    Object.values(rules).some(Boolean),
    JSON.stringify({
      paint,
      placeholder,
      iconColor,
      borderRatios,
      fillRatio,
      textRatios,
      outlineRatio,
    })
  ).toBe(true);
}

Then('the file filter is an identifiable field', async () => {
  const page = getPage();
  const search = page.getByTestId('file-search');
  await search.focus();
  // A key press makes the focus keyboard focus, which shows the focus outline.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(search).toBeFocused();
  await expectIdentifiableField({
    box: search,
    input: search,
    icon: search.locator('xpath=preceding-sibling::*[local-name()="svg"]'),
  });
});

Then('the comment editor is an identifiable field', async () => {
  const page = getPage();
  const input = page.locator('[data-testid="comment-input"] textarea.w-md-editor-text-input');
  await input.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(input).toBeFocused();
  await expectIdentifiableField({
    box: page.locator('[data-testid="comment-input"] .w-md-editor-content'),
    input,
  });
});

Then('the segment selection has a visible boundary', async () => {
  const page = getPage();
  const split = page.getByTestId('view-mode-split');
  const unified = page.getByTestId('view-mode-unified');
  await expect(split).toHaveAttribute('aria-pressed', 'true');
  await unified.click();
  await expect(unified).toHaveAttribute('aria-pressed', 'true');
  await expect(split).toHaveCSS('border-color', 'rgba(0, 0, 0, 0)');
  const border = await unified.evaluate(element => getComputedStyle(element).borderTopColor);
  const track = await unified.locator('xpath=ancestor::*[@role="group"][1]').evaluate(readPaint);
  const trackColor = over(parseColor(track.fill), composite(track.backdrop));
  expect(border).toMatch(/^rgb\(/);
  expect(contrast(parseColor(border), trackColor)).toBeGreaterThanOrEqual(3);
});

When(
  'I add a {string} comment on new line {int} of {string}',
  async ({}, category: string, line: number, filePath: string) => {
    await triggerCommentIcon(filePath, line, 'new');
    const page = getPage();
    await page.locator('[data-testid="comment-input"] textarea').fill('Categorized comment');
    await page.locator(`[data-testid="category-option-${category}"]`).click();
    await page.locator('[data-testid="add-comment-btn"]').click();
    await expect(page.locator('[data-testid="comment-input"]')).toHaveCount(0);
  }
);

When(
  'I open a comment draft on new line {int} of {string}',
  async ({}, line: number, filePath: string) => {
    await triggerCommentIcon(filePath, line, 'new');
  }
);

Then('all text should meet WCAG AA contrast', async () => {
  const page = getPage();
  // Rendered previews and diagrams settle asynchronously.
  await page.waitForLoadState('networkidle');
  const height = await page.evaluate(() =>
    Math.max(
      document.documentElement.scrollHeight,
      ...[...document.querySelectorAll('*')].map(element => element.scrollHeight)
    )
  );
  await page.setViewportSize({ width: 1280, height: Math.min(height, 16_000) });
  await page.addScriptTag({ path: require.resolve('axe-core') });
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: typeof import('axe-core') }).axe;
    const result = await axe.run(document, { runOnly: ['color-contrast'] });
    return result.violations.flatMap(violation =>
      violation.nodes.map(node => `${node.target.join(' ')}: ${node.any[0]?.message ?? ''}`)
    );
  });
  expect(violations).toEqual([]);
});
