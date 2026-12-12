import { expect, test } from '@playwright/test';
import { appendFileSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { triggerCommentIcon } from '../fixtures/comment-actions';
import { createCodeReviewFixture } from '../screenshots/screenshot-fixtures';
import { startServe, type ServeProcess } from '../serve/serve-process';

for (const theme of ['light', 'dark']) {
  test(`serve overview and composer in ${theme}`, async ({ page }) => {
    const root = mkdtempSync(join(tmpdir(), 'self-review-visual-'));
    const fixture = createCodeReviewFixture();
    const repository = join(root, 'session-service');
    let serve: ServeProcess | undefined;
    try {
      renameSync(fixture, repository);
      appendFileSync(join(repository, '.self-review.yaml'), `\ntheme: ${theme}\n`);
      // The test never saves. A stable path keeps the output label comparable across runs.
      serve = await startServe(['--output', join(tmpdir(), 'self-review-visual.xml')], repository);
      await page.goto(serve.url);
      await expect(page.getByTestId('file-entry-src/config.ts')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`serve-overview-${theme}.png`, { timeout: 15_000 });

      await triggerCommentIcon(page, 'src/config.ts', 4, 'new');
      await page
        .getByTestId('comment-input')
        .locator('textarea')
        .fill('Validate the session length.');
      await page.getByTestId('file-section-src/config.ts').evaluate(section => {
        section.scrollIntoView({ block: 'start' });
      });
      await page.mouse.move(120, 700);
      await expect(page).toHaveScreenshot(`serve-composer-${theme}.png`, { timeout: 15_000 });
    } finally {
      serve?.kill();
      rmSync(root, { force: true, recursive: true });
      rmSync(fixture, { force: true, recursive: true });
    }
  });
}
