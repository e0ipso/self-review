/**
 * Webapp step definitions for Feature 02: File Tree Navigation.
 * Same logic as Electron steps — only imports differ.
 */
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { getPage } from './app';

const { When, Then } = createBdd();

When('I click {string} in the file tree', async ({}, filePath: string) => {
  const page = getPage();
  await page.locator(`[data-testid="file-entry-${filePath}"]`).click();
});

Then('the diff viewer should scroll to the {string} file section', async ({}, filePath: string) => {
  const page = getPage();
  const section = page.locator(`[data-testid="file-section-${filePath}"]`);
  await expect(section).toBeVisible();
  // Wait for scroll animation to complete
  await page.waitForTimeout(500);
  const viewport = page.viewportSize();
  if (viewport) {
    await expect(async () => {
      const box = await section.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeLessThan(viewport.height);
    }).toPass({ timeout: 5000 });
  }
});

Then('the {string} entry in the file tree should be highlighted', async ({}, filePath: string) => {
  const page = getPage();
  const entry = page.locator(`[data-testid="file-entry-${filePath}"]`);
  await expect(entry).toHaveAttribute('aria-selected', 'true');
});

When('I scroll the diff viewer to the {string} file section', async ({}, filePath: string) => {
  const page = getPage();
  const section = page.locator(`[data-testid="file-section-${filePath}"]`);
  await section.scrollIntoViewIfNeeded();
  await page.locator(`[data-testid="file-entry-${filePath}"]`).waitFor({ state: 'visible' });
  await page
    .waitForFunction(
      (fp: string) => {
        const entry = document.querySelector(`[data-testid="file-entry-${fp}"]`);
        return entry?.getAttribute('aria-selected') === 'true';
      },
      filePath,
      { timeout: 5000 }
    )
    .catch(() => {});
});

When('I type {string} in the file tree search input', async ({}, query: string) => {
  const page = getPage();
  await page.locator('[data-testid="file-search"]').fill(query);
});

When('I clear the file tree search input', async () => {
  const page = getPage();
  await page.locator('[data-testid="file-search"]').fill('');
});

Then('the file tree should show {string}', async ({}, filePath: string) => {
  const page = getPage();
  await expect(page.locator(`[data-testid="file-entry-${filePath}"]`)).toBeVisible();
});

Then('the file tree should not show {string}', async ({}, filePath: string) => {
  const page = getPage();
  await expect(page.locator(`[data-testid="file-entry-${filePath}"]`)).toHaveCount(0);
});

When('I collapse the file tree', async () => {
  const page = getPage();
  await page.locator('[data-testid="file-tree-toggle"]').click();
  await expect(page.locator('[data-testid="file-tree-toggle"]')).toHaveAttribute(
    'aria-expanded',
    'false'
  );
});

When('I press {string}', async ({}, key: string) => {
  await getPage().keyboard.press(key);
});

Then('the file tree should be expanded', async () => {
  const page = getPage();
  await expect(page.locator('[data-testid="file-tree-toggle"]')).toHaveAttribute(
    'aria-expanded',
    'true'
  );
});

Then('hint labels should be shown over the file tree', async () => {
  const page = getPage();
  const labels = page.locator('[data-testid="hint-overlay"] [data-testid^="hint-label-"]');
  await expect(labels.first()).toBeVisible();

  // Labels sit at their target's rect, so one inside the panel's box means
  // the collector measured the restored tree rather than the collapsed one.
  const panelId = await page
    .locator('[data-testid="file-tree-toggle"]')
    .getAttribute('aria-controls');
  expect(panelId).toBeTruthy();
  const panelBox = await page.locator(`[id="${panelId}"]`).boundingBox();
  const labelBox = await labels.first().boundingBox();
  expect(panelBox).not.toBeNull();
  expect(labelBox).not.toBeNull();
  expect(labelBox!.x).toBeGreaterThanOrEqual(panelBox!.x);
  expect(labelBox!.x).toBeLessThan(panelBox!.x + panelBox!.width);
});

Then('only the diff viewer should have scrolled', async ({}) => {
  const page = getPage();
  // Give the navigation's smooth scroll time to settle before measuring.
  await page.waitForTimeout(500);
  const scrolledAncestors = await page.evaluate(() => {
    const scroller = document.querySelector('[data-scroll-container="diff"]');
    const moved: string[] = [];
    for (let node = scroller?.parentElement; node; node = node.parentElement) {
      if (node.scrollTop !== 0)
        moved.push(`${node.tagName}#${node.id} scrollTop=${node.scrollTop}`);
    }
    return moved;
  });
  expect(scrolledAncestors).toEqual([]);
});
