/**
 * Webapp step definitions for Feature 10: Guided Walkthrough Mode.
 * Loads the walkthrough guide fixture through the same adapter seam the
 * Electron app uses for `guide:load` (URL param ?guide=walkthrough).
 */
import { expect } from '@playwright/test';
import { createBdd, DataTable } from 'playwright-bdd';
import { launchWebapp, getPage } from './app';

const { Given, When, Then } = createBdd();

// ── Given ──

Given('the webapp is loaded with fixture data and a walkthrough guide', async () => {
  await launchWebapp({ guide: 'walkthrough' });
});

Given('the webapp is loaded with a walkthrough guide and a writable output path', async () => {
  await launchWebapp({ guide: 'walkthrough', output: 'writable' });
});

// ── When ──

When('I switch the guide mode to {string}', async ({}, mode: string) => {
  const page = getPage();
  const testId = mode === 'Flat' ? 'guide-mode-flat' : 'guide-mode-guided';
  await page.locator(`[data-testid="${testId}"]`).click();
});

When('the review is {int} pixels wide', async ({}, width: number) => {
  await getPage().setViewportSize({ width, height: 800 });
});

When('I switch to {string} using the toolbar overflow', async ({}, mode: string) => {
  const page = getPage();
  await page.getByRole('button', { name: 'More review controls' }).click();
  const menu = page.getByRole('menu', { name: 'More review controls' });
  await menu.getByRole('menuitemradio', { name: mode, exact: true }).click();
  await expect(menu).toHaveCount(0);
});

When('I hide the sidebar from the toolbar', async () => {
  const toggle = getPage().getByTestId('file-tree-toggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

Then('Finish Review should be fully visible and clickable', async () => {
  const finish = getPage().getByTestId('finish-review-btn');
  await expect(finish).toBeInViewport({ ratio: 1 });
  await finish.click({ trial: true });
});

Then('the output filename should be visible beside the review summary', async () => {
  const page = getPage();
  const output = page.getByTestId('output-path').getByText('review.xml', { exact: true });
  await expect(output).toBeInViewport({ ratio: 1 });
  const fits = await output.evaluate(element => element.scrollWidth <= element.clientWidth);
  expect(fits).toBe(true);

  await page.getByRole('button', { name: 'Review summary', exact: true }).click();
  const summary = page.getByRole('dialog', { name: 'Review summary' });
  await expect(summary.getByTestId('diff-stats')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(summary).toHaveCount(0);

  // The Guide control has its own slot, so it stays in the compact status bar.
  const guide = page.getByTestId('status-bar').getByTestId('guide-hud-overview-btn');
  await expect(guide).toBeInViewport({ ratio: 1 });
  await guide.click();
  await expect(page.getByRole('dialog', { name: 'Review walkthrough' })).toBeVisible();
});

// ── Then: grouping and ordering ──

Then('the file tree should show guide groups in this order:', async ({}, table: DataTable) => {
  const page = getPage();
  const expected = table.hashes();
  const headers = page.locator('[data-testid="file-tree"] [data-testid^="guide-group-"]');
  await expect(headers).toHaveCount(expected.length);
  for (let i = 0; i < expected.length; i++) {
    const header = headers.nth(i);
    await expect(header).toHaveAttribute('data-testid', `guide-group-${expected[i].group}`);
    if (expected[i].rationale) {
      await expect(header).toContainText(expected[i].rationale);
    }
  }
});

Then('the file tree should list files in this order:', async ({}, table: DataTable) => {
  const page = getPage();
  const expectedFiles = table.hashes().map(row => row.file);
  const entries = page.locator('[data-testid="file-tree"] [data-testid^="file-entry-"]');
  await expect(entries).toHaveCount(expectedFiles.length);
  const actualFiles: string[] = [];
  for (let i = 0; i < expectedFiles.length; i++) {
    const testId = await entries.nth(i).getAttribute('data-testid');
    if (testId) actualFiles.push(testId.replace('file-entry-', ''));
  }
  expect(actualFiles).toEqual(expectedFiles);
});

Then(
  '{string} should appear under guide group {string}',
  async ({}, filePath: string, groupName: string) => {
    const page = getPage();
    // Walk the tree's group headers and entries in DOM order; the group a
    // file belongs to is the nearest preceding header.
    const groupOfFile = await page.evaluate((fp: string) => {
      const nodes = document.querySelectorAll('[data-testid="file-tree"] [data-testid]');
      let currentGroup: string | null = null;
      for (const node of Array.from(nodes)) {
        const testId = node.getAttribute('data-testid') ?? '';
        if (testId.startsWith('guide-group-')) {
          currentGroup = testId.replace('guide-group-', '');
        } else if (testId === `file-entry-${fp}`) {
          return currentGroup;
        }
      }
      return null;
    }, filePath);
    expect(groupOfFile).toBe(groupName);
  }
);

// ── Then: guide descriptions ──

Then(
  'the file tree entry for {string} should show guide description {string}',
  async ({}, filePath: string, description: string) => {
    const page = getPage();
    const desc = page.locator(`[data-testid="guide-file-description-${filePath}"]`);
    await expect(desc).toBeVisible();
    await expect(desc).toHaveText(description);
  }
);

Then(
  'the file section for {string} should show guide description {string}',
  async ({}, filePath: string, description: string) => {
    const page = getPage();
    const desc = page.locator(`[data-testid="file-guide-description-${filePath}"]`);
    await expect(desc).toBeVisible();
    await expect(desc).toHaveText(description);
  }
);

// ── Then: overview panel ──

Then('the guide overview panel should be visible above the first file section', async () => {
  const page = getPage();
  const overview = page.locator('[data-testid="guide-overview"]');
  await expect(overview).toBeVisible();
  // The overview must precede the first file section in document order.
  const precedesFirstSection = await page.evaluate(() => {
    const overviewEl = document.querySelector('[data-testid="guide-overview"]');
    const firstSection = document.querySelector('[data-testid^="file-section-"]');
    if (!overviewEl || !firstSection) return false;
    return Boolean(
      overviewEl.compareDocumentPosition(firstSection) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
  expect(precedesFirstSection).toBe(true);
});

Then('the guide overview should render a Mermaid diagram as SVG', async () => {
  const page = getPage();
  // The diagram is an SVG image shown through <img>; its markup never joins
  // the document, so there is no inline svg[id^="mermaid-"] to look for.
  const image = page.locator('[data-testid="guide-overview"] img[alt="Mermaid diagram"]');
  await expect(image.first()).toBeVisible({ timeout: 10000 });
  await expect(image.first()).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/);
});

Then('the guide overview panel should not be visible', async () => {
  const page = getPage();
  await expect(page.locator('[data-testid="guide-overview"]')).toHaveCount(0);
});

When('I choose the {string} stop in the walkthrough overview', async ({}, name: string) => {
  const page = getPage();
  await page.getByTestId('guide-hud-overview-btn').click();
  const dialog = page.getByRole('dialog', { name: 'Review walkthrough' });
  await dialog
    .getByRole('list', { name: 'Walkthrough stops' })
    .getByRole('button', { name })
    .click();
  await expect(dialog).toHaveCount(0);
});

Then('the {string} chapter opener should have keyboard focus', async ({}, name: string) => {
  const chapter = getPage().getByTestId(`guide-chapter-${name}`);
  await expect(chapter).toBeFocused();
  await expect(chapter).toBeInViewport();
});

Then('the status bar guide should show stop {string}', async ({}, text: string) => {
  await expect(getPage().getByTestId('guide-hud-overview-btn')).toContainText(text);
});

// ── Then: regression guard ──

Then('the guide mode toggle should not be present', async () => {
  const page = getPage();
  await expect(page.locator('[data-testid="guide-mode-guided"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="guide-mode-flat"]')).toHaveCount(0);
});

Then('the file tree should show no guide groups', async () => {
  const page = getPage();
  await expect(page.locator('[data-testid="file-tree"] [data-testid^="guide-group-"]')).toHaveCount(
    0
  );
});
