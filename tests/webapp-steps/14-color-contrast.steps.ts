/**
 * Webapp step definitions for Feature 14: Color contrast.
 *
 * The jsdom axe tests disable `color-contrast` because jsdom computes no
 * layout or colors, so this rule runs here, in a real browser.
 */
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { launchWebapp, getPage, triggerCommentIcon } from './app';

const { Given, When, Then } = createBdd();

Given('the webapp is loaded for a contrast check with {string}', async ({}, query: string) => {
  await launchWebapp(Object.fromEntries(new URLSearchParams(query)));
});

function contrast(first: string, second: string): number {
  const luminance = (color: string) => {
    const [r, g, b] = color
      .match(/\d+/g)!
      .map(Number)
      .slice(0, 3)
      .map(channel => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

Then('the file filter and segment selection have visible control boundaries', async () => {
  const page = getPage();
  const search = page.getByTestId('file-search');
  await search.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(search).toBeFocused();
  const field = await search.evaluate(element => {
    const style = getComputedStyle(element);
    let surface = element.parentElement!;
    while (
      surface.parentElement &&
      getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)'
    ) {
      surface = surface.parentElement;
    }
    return {
      backdrop: getComputedStyle(surface).backgroundColor,
      fill: style.backgroundColor,
      border: style.borderColor,
      outline: style.outline,
      outlineColor: style.outlineColor,
    };
  });
  expect(field.border).toMatch(/^rgb\(/);
  expect(contrast(field.border, field.backdrop)).toBeGreaterThanOrEqual(3);
  expect(contrast(field.border, field.fill)).toBeGreaterThanOrEqual(3);
  expect(field.outline).toBe(`${field.outlineColor} solid 2px`);
  expect(field.outlineColor).toMatch(/^rgb\(/);
  expect(contrast(field.outlineColor, field.backdrop)).toBeGreaterThanOrEqual(3);

  const split = page.getByTestId('view-mode-split');
  const unified = page.getByTestId('view-mode-unified');
  await expect(split).toHaveAttribute('aria-pressed', 'true');
  await unified.click();
  await expect(unified).toHaveAttribute('aria-pressed', 'true');
  await expect(split).toHaveCSS('border-color', 'rgba(0, 0, 0, 0)');
  const selected = await unified.evaluate(element => ({
    border: getComputedStyle(element).borderColor,
    track: getComputedStyle(element.closest('[role="group"]')!).backgroundColor,
  }));
  expect(selected.border).toMatch(/^rgb\(/);
  expect(contrast(selected.border, selected.track)).toBeGreaterThanOrEqual(3);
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
