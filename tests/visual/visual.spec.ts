/**
 * Screenshot regression tests for the shared review UI.
 *
 * The webapp harness renders the same React components as the Electron
 * renderer and serve mode. Each scenario is compared against a committed
 * baseline in light and dark at 1280x800. Fonts and rasterization differ
 * between machines, so run this project only inside the Playwright image
 * that matches the installed @playwright/test:
 *
 *   npm run test:visual           compare against the baselines
 *   npm run test:visual:update    rewrite the baselines after a deliberate change
 */
import { expect, test, type Page } from '@playwright/test';
import { triggerCommentIcon } from '../fixtures/comment-actions';
import { startViteServer, stopViteServer } from '../webapp-steps/app';

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];

let baseUrl = '';

test.beforeAll(async () => {
  baseUrl = await startViteServer();
});

test.afterAll(() => {
  stopViteServer();
});

/** Opens the harness with URL fixtures and waits for the review to render. */
async function open(page: Page, theme: Theme, params: Record<string, string> = {}): Promise<void> {
  await page.goto(`${baseUrl}/?${new URLSearchParams({ theme, ...params })}`);
  const ready =
    params.fixture === 'empty'
      ? page.getByTestId('empty-diff-help')
      : page.locator('[data-testid^="file-entry-"]').first();
  await ready.waitFor({ state: 'visible', timeout: 30_000 });
}

async function expectScreen(page: Page, name: string, theme: Theme): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${name}-${theme}.png`);
}

/** Jumps to login.ts once its saved comments are on screen, and waits for the jump to finish. */
async function showLoginThreads(page: Page): Promise<void> {
  await page.getByText('Is every caller updated?').waitFor();
  await page.getByTestId('file-entry-src/auth/login.ts').click();
  const header = page.getByTestId('file-header-src/auth/login.ts');
  await expect.poll(async () => (await header.boundingBox())?.y ?? Infinity).toBeLessThan(100);
}

/**
 * Scrolls a file section to the top of the diff and parks the pointer on the empty sidebar,
 * so neither the scroll offset nor a hover state depends on how the scenario got there.
 */
async function pinSection(page: Page, path: string): Promise<void> {
  await page
    .getByTestId(`file-section-${path}`)
    .evaluate(section => section.scrollIntoView({ block: 'start' }));
  await page.mouse.move(120, 700);
}

async function openComposer(page: Page): Promise<void> {
  await triggerCommentIcon(page, 'src/config.ts', 4, 'new');
  await page
    .getByTestId('comment-input')
    .locator('textarea')
    .fill('Should the session length be validated here?');
  await pinSection(page, 'src/config.ts');
}

async function openGuide(page: Page, theme: Theme): Promise<void> {
  await open(page, theme, { guide: 'walkthrough' });
  await page.getByTestId('guide-chapter-stage').waitFor();
}

function guideDock(page: Page) {
  return page.getByRole('navigation', { name: 'Chapter navigation' });
}

/** Opens the Journey/Checks sheet and parks the pointer off it, so no hover state shows. */
async function openGuideSheet(page: Page, opener: ReturnType<Page['locator']>): Promise<void> {
  await opener.click();
  await page.locator('[data-testid="guide-journey-sheet"][data-open="true"]').waitFor();
  await page.mouse.move(120, 700);
}

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test('overview in split view', async ({ page }) => {
      await open(page, theme, { view: 'split' });
      await expectScreen(page, 'overview-split', theme);
    });

    test('unified view', async ({ page }) => {
      await open(page, theme, { view: 'unified' });
      await expectScreen(page, 'unified', theme);
    });

    test('comment thread', async ({ page }) => {
      await open(page, theme, { comments: 'resumed' });
      await showLoginThreads(page);
      await expectScreen(page, 'comment-thread', theme);
    });

    test('review comments sheet', async ({ page }) => {
      await open(page, theme, { comments: 'resumed' });
      await showLoginThreads(page);
      await page.getByTestId('review-comments-button').click();
      await page.getByTestId('review-comments-sheet-add-btn').click();
      const composer = page.getByTestId('sheet-comment-input');
      await composer.locator('textarea').fill('Add a migration note for the session change.');
      await page.getByTestId('sheet-add-comment-btn').click();
      await composer.waitFor({ state: 'detached' });
      await page.mouse.move(120, 700);
      await expectScreen(page, 'review-comments-sheet', theme);
    });

    test('composer open', async ({ page }) => {
      await open(page, theme);
      await openComposer(page);
      await expectScreen(page, 'composer', theme);
    });

    test('file filter', async ({ page }) => {
      await open(page, theme);
      await page.getByTestId('file-search').fill('auth');
      await expectScreen(page, 'file-filter', theme);
    });

    test('guide chapter', async ({ page }) => {
      await openGuide(page, theme);
      await expectScreen(page, 'guide-chapter', theme);
    });

    test('guide split file and note', async ({ page }) => {
      await openGuide(page, theme);
      await page
        .getByRole('checkbox', { name: 'Check that the attempt count is read from the defaults' })
        .click();
      await pinSection(page, 'src/retry.ts');
      await expectScreen(page, 'guide-split-note', theme);
    });

    test('guide journey sheet', async ({ page }) => {
      await openGuide(page, theme);
      await pinSection(page, 'src/auth/login.ts');
      await openGuideSheet(page, guideDock(page).getByRole('button', { name: 'Journey' }));
      await page
        .getByTestId('guide-journey-sheet')
        .locator('img[alt="Mermaid diagram"]')
        .waitFor({ timeout: 10_000 });
      await expectScreen(page, 'guide-journey-sheet', theme);
    });

    test('guide checks sheet', async ({ page }) => {
      await openGuide(page, theme);
      await page
        .getByRole('checkbox', { name: 'Confirm every caller handles a null result' })
        .click();
      await pinSection(page, 'src/auth/login.ts');
      await openGuideSheet(page, page.getByTestId('guide-checks-button'));
      await expectScreen(page, 'guide-checks-sheet', theme);
    });

    test('rendered Markdown', async ({ page }) => {
      await open(page, theme, { fixture: 'markdown' });
      await page
        .getByTestId('file-header-docs/new-docs.md')
        .locator('[aria-label="Rendered view"]')
        .click();
      await page.locator('.rendered-markdown-view').first().waitFor();
      await expectScreen(page, 'rendered-markdown', theme);
    });

    test('empty diff', async ({ page }) => {
      await open(page, theme, { fixture: 'empty' });
      await expectScreen(page, 'empty-diff', theme);
    });

    test('undo notice after a delete', async ({ page }) => {
      await open(page, theme, { comments: 'resumed' });
      await page.getByText('Is every caller updated?').waitFor();
      await page
        .getByTestId('file-section-src/auth/login.ts')
        .getByRole('button', { name: 'Delete' })
        .first()
        .click();
      await page.getByTestId('deletion-undo-btn').waitFor();
      await expectScreen(page, 'undo-notice', theme);
    });

    test('draft sheet', async ({ page }) => {
      await open(page, theme);
      await openComposer(page);
      await page.getByRole('button', { name: 'Collapse src/config.ts' }).click();
      await pinSection(page, 'README.md');
      await page.getByRole('button', { name: '1 draft' }).click();
      await page
        .getByRole('dialog', { name: 'Unfinished drafts' })
        .getByRole('button', { name: 'Continue draft' })
        .click();
      await page.getByRole('dialog', { name: 'Continue draft' }).waitFor();
      await expectScreen(page, 'draft-sheet', theme);
    });

    test('sidebar context menu', async ({ page }) => {
      await open(page, theme);
      await page.getByTestId('file-entry-README.md').click({ button: 'right' });
      await page.getByRole('menu').waitFor();
      await expectScreen(page, 'sidebar-context-menu', theme);
    });
  });
}
