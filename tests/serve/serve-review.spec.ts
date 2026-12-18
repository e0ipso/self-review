/**
 * Serve mode, end to end: a real fixture repository, the built executable run
 * as an ordinary child process, a real browser, and the document it leaves on
 * disk.
 *
 * The assertion is the file. `POST /api/review` publishes the document before
 * it answers, so the page's "Review saved" is read as a claim and the output
 * path is read back to check it, after the process has exited. See
 * recoverable-submission.spec.ts for what happens when publishing fails.
 */
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestRepo } from '../fixtures/test-repo';
import { triggerCommentIcon } from '../fixtures/comment-actions';
import { startServe, ServeProcess } from './serve-process';
import { commentsFor, filesOf, readReviewDocument, validateAgainstV3Xsd } from './review-document';

/**
 * The fixture's unstaged changes: four tracked files and two untracked ones.
 * The output file lives outside the repository so it cannot become a seventh.
 */
const FIXTURE_FILE_COUNT = 6;
const COMMENTED_FILE = 'src/auth/login.ts';

let repoDir: string | null = null;
let outputDir: string | null = null;
let serve: ServeProcess | null = null;

test.afterEach(() => {
  serve?.kill();
  serve = null;
  for (const dir of [repoDir, outputDir]) {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
  repoDir = null;
  outputDir = null;
});

test('a review completed in the browser is written to the output file', async ({ page }) => {
  repoDir = createTestRepo();
  outputDir = mkdtempSync(join(tmpdir(), 'self-review-serve-out-'));
  const outputPath = join(outputDir, 'review.xml');

  serve = await startServe(['--output', outputPath], repoDir);

  await page.goto(serve.url);
  await expect(page.locator('[data-testid^="file-entry-"]')).toHaveCount(FIXTURE_FILE_COUNT, {
    timeout: 15_000,
  });

  await triggerCommentIcon(page, COMMENTED_FILE, 5, 'new');
  await page.locator('[data-testid="comment-input"] textarea').fill('Fix this');
  await page.locator('[data-testid="add-comment-btn"]').click();
  await expect(page.locator('[data-testid="comment-input"]')).toHaveCount(0);

  // Nothing is saved until the review is completed — no autosave, no draft.
  expect(existsSync(outputPath)).toBe(false);

  await page.locator('[data-testid="finish-review-btn"]').click();

  // The page may say so only once the file exists; the process stops after.
  await expect(page.getByText('Review saved')).toBeVisible({ timeout: 15_000 });

  // ── The artifact, after the process that writes it has gone ──

  const exitCode = await serve.waitForExit(20_000);
  expect(exitCode).toBe(0);
  expect(serve.stdout()).toBe('');

  expect(existsSync(outputPath)).toBe(true);
  const document = readReviewDocument(outputPath);

  expect(document.review['@_timestamp']).toBeTruthy();
  expect(document.review['@_repository']).toBe(repoDir);
  expect(
    filesOf(document)
      .map(file => file['@_path'])
      .sort()
  ).toEqual([
    'README.md',
    'docs/architecture.md',
    'src/auth/login.ts',
    'src/config.ts',
    'src/legacy.ts',
    'src/new-feature.ts',
  ]);

  const comments = commentsFor(document, COMMENTED_FILE);
  expect(comments).toHaveLength(1);
  expect(comments[0].body).toBe('Fix this');
  expect(String(comments[0]['@_new-line-start'])).toBe('5');
  expect(String(comments[0]['@_new-line-end'])).toBe('5');
  expect(comments[0]['@_old-line-start']).toBeUndefined();
  expect(comments[0]['@_old-line-end']).toBeUndefined();

  // The document the desktop application is held to is the document this one
  // has to be, so it is validated against the same schema.
  const validation = await validateAgainstV3Xsd(outputPath);
  expect(validation.errors).toEqual([]);
  expect(validation.valid).toBe(true);
});

/** A 1x1 PNG. */
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const REVIEW_COMMENT = 'The change as a whole needs a migration note';

test('a review-level comment with an image is written before the files and resumed', async ({
  page,
}) => {
  repoDir = createTestRepo();
  outputDir = mkdtempSync(join(tmpdir(), 'self-review-serve-out-'));
  const outputPath = join(outputDir, 'review.xml');

  serve = await startServe(['--output', outputPath], repoDir);
  await page.goto(serve.url);
  await expect(page.locator('[data-testid^="file-entry-"]')).toHaveCount(FIXTURE_FILE_COUNT, {
    timeout: 15_000,
  });

  await triggerCommentIcon(page, COMMENTED_FILE, 5, 'new');
  await page.locator('[data-testid="comment-input"] textarea').fill('Fix this');
  await page.locator('[data-testid="add-comment-btn"]').click();

  await page.getByTestId('review-comments-button').click();
  await page.getByTestId('review-comments-sheet-add-btn').click();
  const composer = page.getByTestId('sheet-comment-input');
  await composer.locator('textarea').fill(REVIEW_COMMENT);
  const dataTransfer = await page.evaluateHandle(base64 => {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'sketch.png', { type: 'image/png' }));
    return transfer;
  }, PNG_BASE64);
  await composer.locator('textarea').dispatchEvent('drop', { dataTransfer });
  await expect(composer.getByRole('img', { name: 'Attachment preview' })).toBeVisible();
  await page.getByTestId('sheet-add-comment-btn').click();
  await expect(composer).toHaveCount(0);

  await page.locator('[data-testid="finish-review-btn"]').click();
  await expect(page.getByText('Review saved')).toBeVisible({ timeout: 15_000 });
  expect(await serve.waitForExit(20_000)).toBe(0);

  const xml = readFileSync(outputPath, 'utf-8');
  // One review-level comment, as a direct child of <review>, before the first <file>.
  expect(xml.match(/^ {2}<comment>/gm)).toHaveLength(1);
  expect(xml.indexOf('  <comment>')).toBeLessThan(xml.indexOf('<file '));
  const document = readReviewDocument(outputPath);
  const reviewComment = document.review.comment;
  expect(reviewComment.body).toBe(REVIEW_COMMENT);
  const asset = reviewComment.attachment['@_path'] as string;
  expect(asset).toMatch(/^\.self-review-assets\//);
  expect(readFileSync(join(outputDir, asset))).toEqual(Buffer.from(PNG_BASE64, 'base64'));
  expect(commentsFor(document, COMMENTED_FILE)).toHaveLength(1);
  const validation = await validateAgainstV3Xsd(outputPath);
  expect(validation.errors).toEqual([]);
  expect(validation.valid).toBe(true);

  serve = await startServe(['--resume-from', outputPath, '--output', outputPath], repoDir);
  await page.goto(serve.url);
  await page.getByTestId('review-comments-button').click();
  const reviewPart = page.getByTestId('review-comments-sheet-review');
  await expect(reviewPart).toContainText(REVIEW_COMMENT, { timeout: 15_000 });
  await expect(reviewPart.getByRole('img', { name: 'Attachment' })).toBeVisible();
});

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf-8' }).trim();
}

/** Commits the fixture's working-tree changes and returns the pinned pair. */
function commitFixtureChanges(repo: string): { baseSha: string; headSha: string } {
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'Feature');
  return { baseSha: git(repo, 'rev-parse', 'HEAD~1'), headSha: git(repo, 'rev-parse', 'HEAD') };
}

/** A v2 guide for the fixture diff, with one note that carries a check. */
const CHECK_TEXT = 'Confirm every caller handles a null result';
const NOTE_TEXT = 'Failed lookups now return null instead of throwing.';
const guideXml = (baseSha: string, headSha: string) => `<?xml version="1.0" encoding="UTF-8"?>
<guide xmlns="urn:self-review-guide:v2" base-sha="${baseSha}" head-sha="${headSha}">
  <group name="Core change">
    <rationale>The login flow the rest of the change depends on.</rationale>
    <slice path="${COMMENTED_FILE}">
      <description>Rewrites the login flow with sessions and logging.</description>
      <note line="7">
        <text>${NOTE_TEXT}</text>
        <check>${CHECK_TEXT}</check>
      </note>
    </slice>
  </group>
</guide>
`;

test('a ticked guide check is never written to the output file', async ({ page }) => {
  repoDir = createTestRepo();
  outputDir = mkdtempSync(join(tmpdir(), 'self-review-serve-out-'));
  const outputPath = join(outputDir, 'review.xml');
  const { baseSha, headSha } = commitFixtureChanges(repoDir);
  // Named explicitly: a guide is never discovered next to the output file.
  const guidePath = join(outputDir, 'review.guide.xml');
  writeFileSync(guidePath, guideXml(baseSha, headSha));

  serve = await startServe([guidePath, '--output', outputPath], repoDir);
  await page.goto(serve.url);

  const stage = page.getByTestId('guide-chapter-stage');
  await expect(stage.getByRole('heading', { level: 2, name: 'Core change' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(stage.getByRole('complementary', { name: 'Guide note' })).toContainText(NOTE_TEXT);
  const counter = page.getByTestId('guide-checks-button');
  await expect(counter).toHaveText('0/1');
  const check = stage.getByRole('checkbox', { name: CHECK_TEXT, exact: true });
  await check.click();
  await expect(check).toBeChecked();
  await expect(counter).toHaveText('1/1');

  await page.locator('[data-testid="finish-review-btn"]').click();
  await expect(page.getByText('Review saved')).toBeVisible({ timeout: 15_000 });
  expect(await serve.waitForExit(20_000)).toBe(0);

  // Check state is session-local: the document holds no note, check, or guide trace.
  const xml = readFileSync(outputPath, 'utf-8');
  for (const absent of [CHECK_TEXT, NOTE_TEXT, '<check', '<note', 'guide']) {
    expect(xml).not.toContain(absent);
  }
  expect(filesOf(readReviewDocument(outputPath))).toHaveLength(FIXTURE_FILE_COUNT);
  const validation = await validateAgainstV3Xsd(outputPath);
  expect(validation.errors).toEqual([]);
  expect(validation.valid).toBe(true);
});

test('a PR/MR guide is refused before the listener opens', async () => {
  repoDir = createTestRepo();
  outputDir = mkdtempSync(join(tmpdir(), 'self-review-serve-out-'));
  const sha = git(repoDir, 'rev-parse', 'HEAD');
  const guidePath = join(outputDir, 'remote.guide.xml');
  const outputPath = join(outputDir, 'review.xml');
  const remote = `remote-url="https://github.com/acme/widgets/pull/7" remote-forge="github" remote-base-sha="${sha}" remote-head-sha="${sha}"`;
  writeFileSync(guidePath, guideXml(sha, sha).replace(/base-sha="\w+" head-sha="\w+"/, remote));

  await expect(startServe([guidePath, '--output', outputPath], repoDir)).rejects.toThrow(
    /exited with code 1 before serving[\s\S]*PR\/MR guides are supported only in the desktop app/
  );
  expect(existsSync(outputPath)).toBe(false);
});
