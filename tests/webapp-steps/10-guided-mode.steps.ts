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

// ── Then: chapter stage ──

function chapterStage() {
  return getPage().getByTestId('guide-chapter-stage');
}

function fileSection(filePath: string) {
  return getPage().locator(`[data-testid="file-section-${filePath}"]`);
}

function chapterDock() {
  return getPage().getByRole('navigation', { name: 'Chapter navigation' });
}

function guideSheet() {
  return getPage().getByTestId('guide-journey-sheet');
}

Then(
  'the chapter stage should show chapter {string} as {string}',
  async ({}, name: string, position: string) => {
    const header = chapterStage().getByTestId('guide-chapter-header');
    await expect(header.getByRole('heading', { level: 2 })).toHaveText(name);
    await expect(header).toContainText(position);
  }
);

Then('the chapter stage should show only these files:', async ({}, table: DataTable) => {
  const sections = chapterStage().locator('[data-testid^="file-section-"]');
  const expected = table.hashes().map(row => `file-section-${row.file}`);
  await expect(sections).toHaveCount(expected.length);
  const actual = await sections.evaluateAll(elements =>
    elements.map(element => element.getAttribute('data-testid'))
  );
  expect(actual).toEqual(expected);
});

Then('the chapter stage should not be visible', async () => {
  await expect(chapterStage()).toHaveCount(0);
  await expect(getPage().getByTestId('guide-dock-layer')).toHaveCount(0);
});

Then('the guide overview panel should not be visible', async () => {
  // Guide v2 has no overview panel above the files; the overview lives in the Journey sheet.
  const page = getPage();
  await expect(page.getByTestId('guide-overview')).toHaveCount(0);
  await expect(page.getByText('What this change does')).toBeHidden();
});

Then('the status bar should have no guide control', async () => {
  const statusBar = getPage().getByTestId('status-bar');
  await expect(statusBar).toBeVisible();
  await expect(statusBar.locator('[data-testid^="guide-"]')).toHaveCount(0);
  await expect(statusBar.getByRole('button', { name: /guide|walkthrough|journey/i })).toHaveCount(
    0
  );
});

When('I click {string} in the chapter dock', async ({}, name: string) => {
  await chapterDock().getByRole('button', { name, exact: true }).click();
});

Then(
  'the {string} button in the chapter dock should have keyboard focus',
  async ({}, name: string) => {
    await expect(chapterDock().getByRole('button', { name, exact: true })).toBeFocused();
  }
);

// ── Split files ──

Then(
  'the {string} file section should say {string}',
  async ({}, filePath: string, text: string) => {
    await expect(fileSection(filePath).getByTestId('split-file-scope')).toContainText(text);
  }
);

When(
  'I click {string} in the {string} file section',
  async ({}, name: string, filePath: string) => {
    await fileSection(filePath).getByRole('button', { name, exact: true }).click();
  }
);

Then(
  'the {string} file section should show new line {int}',
  async ({}, filePath: string, line: number) => {
    await expect(
      fileSection(filePath).getByRole('button', {
        name: `Comment on new line ${line}`,
        exact: true,
      })
    ).toBeVisible();
  }
);

Then(
  'the {string} file section should not show new line {int}',
  async ({}, filePath: string, line: number) => {
    await expect(fileSection(filePath)).toBeVisible();
    await expect(
      fileSection(filePath).getByRole('button', {
        name: `Comment on new line ${line}`,
        exact: true,
      })
    ).toHaveCount(0);
  }
);

// ── Notes and checks ──

function guideNote(text: string) {
  return chapterStage()
    .getByRole('complementary', { name: 'Guide note' })
    .filter({ hasText: text });
}

Then(
  'the guide note {string} should follow new line {int} in {string}',
  async ({}, text: string, line: number, filePath: string) => {
    const note = guideNote(text);
    await expect(note).toBeVisible();
    const section = fileSection(filePath);
    const [before, after] = [line, line + 1].map(n =>
      section.getByRole('button', { name: `Comment on new line ${n}`, exact: true })
    );
    const order = await note.evaluate(
      (element, [previous, next]) => {
        const precedes = (a: Node, b: Node) =>
          Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        return precedes(previous as Node, element) && precedes(element, next as Node);
      },
      [await before.elementHandle(), await after.elementHandle()]
    );
    expect(order).toBe(true);
  }
);

Then(
  'the guide note {string} should have a background distinct from context lines',
  async ({}, text: string) => {
    const note = guideNote(text);
    // The context line that the fixture note follows, on its new side.
    const context = fileSection('src/auth/login.ts').getByRole('button', {
      name: 'Comment on new line 7',
      exact: true,
    });
    const paint = (element: Element) => {
      // The first opaque background at or above the element.
      for (let node: Element | null = element; node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color;
      }
      return '';
    };
    const noteColor = await note.evaluate(paint);
    const contextColor = await context.evaluate(paint);
    expect(noteColor).not.toBe('');
    expect(noteColor).not.toBe(contextColor);
  }
);

Then('the review checks counter should show {string}', async ({}, text: string) => {
  await expect(getPage().getByTestId('guide-checks-button')).toHaveText(text);
});

When('I tick the check {string}', async ({}, name: string) => {
  const check = chapterStage().getByRole('checkbox', { name, exact: true });
  await check.click();
  await expect(check).toBeChecked();
});

When('I open the review checks from the toolbar', async () => {
  await getPage().getByTestId('guide-checks-button').click();
});

// ── Journey / Checks sheet ──

Then('the guide sheet should be open with the {string} section', async ({}, section: string) => {
  const sheet = guideSheet();
  await expect(sheet).toHaveAttribute('data-open', 'true');
  await expect(sheet).toBeVisible();
  await expect(
    sheet
      .getByRole('group', { name: 'Sheet section' })
      .getByRole('button', { name: new RegExp(`^${section}`), pressed: true })
  ).toBeVisible();
  if (section === 'Journey') {
    await expect(sheet.getByRole('heading', { name: 'Review journey' })).toBeVisible();
  }
});

Then('the guide sheet should say {string}', async ({}, text: string) => {
  await expect(guideSheet()).toContainText(text);
});

Then('the guide sheet should be closed', async () => {
  const sheet = guideSheet();
  await expect(sheet).toHaveAttribute('data-open', 'false');
  await expect(sheet).toHaveAttribute('aria-hidden', 'true');
});

When('I click the file reference {string} in the guide sheet', async ({}, filePath: string) => {
  await guideSheet()
    .getByRole('button', { name: `Go to ${filePath}`, exact: true })
    .click();
});

When('I go to the note of the check {string}', async ({}, check: string) => {
  // Each check row ends with its jump button.
  const row = guideSheet().getByRole('listitem').filter({ hasText: check });
  await row.getByRole('button', { name: /^Go to the note in / }).click();
});

Then('the {string} file header should have keyboard focus', async ({}, filePath: string) => {
  await expect(
    getPage()
      .getByTestId(`file-header-${filePath}`)
      .getByRole('button', { name: new RegExp(`^(Expand|Collapse) ${filePath}$`) })
  ).toBeFocused();
});

Then('the check {string} should have keyboard focus', async ({}, name: string) => {
  const check = chapterStage().getByRole('checkbox', { name, exact: true });
  await expect(check).toBeFocused();
  await expect(check).toBeInViewport();
});

Then('the guide sheet should render a Mermaid diagram as SVG', async () => {
  // The diagram is an SVG image shown through <img>; its markup never joins
  // the document, so there is no inline svg[id^="mermaid-"] to look for.
  const image = guideSheet().locator('img[alt="Mermaid diagram"]');
  await expect(image.first()).toBeVisible({ timeout: 10000 });
  await expect(image.first()).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/);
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
