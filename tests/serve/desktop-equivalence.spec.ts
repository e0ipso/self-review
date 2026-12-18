/**
 * The same repository state, reviewed the same way, through both front ends.
 *
 * Serve mode and the desktop application share `@self-review/core` and
 * `@self-review/react` and differ only in transport, so the document they
 * write for one repository state has to be the same document. This compares
 * them element for element and normalises exactly one attribute — the
 * timestamp, which records when each review was completed. Anything else that
 * differs is a finding about the program, not something for this file to
 * paper over.
 *
 * Both front ends resume the same prior document, which holds a review-level
 * comment. That carries it through each host's resume and submission path.
 *
 * The desktop half needs the packaged renderer (`npm run package`) and a
 * display; without the bundle the case skips rather than pretending, unless
 * SELF_REVIEW_REQUIRE_DESKTOP is set — which CI does, because there the
 * bundle is built by the workflow and its absence is a broken pipeline. The
 * serve half above it runs unconditionally.
 */
import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findElectronBundle } from '../fixtures/electron-app';
import { createTestRepo } from '../fixtures/test-repo';
import { triggerCommentIcon } from '../fixtures/comment-actions';
import { startServe, ServeProcess } from './serve-process';
import { readReviewDocument, toArray, XmlNode } from './review-document';
// Importing this module starts a virtual display when there is none, which is
// what the Electron half below needs and the serve half above does not.
import {
  cleanup as cleanupDesktop,
  getExitCode,
  getStderr,
  launchApp,
  saveAndCloseApp,
} from '../steps/app';

const COMMENTED_FILE = 'src/auth/login.ts';
const COMMENT_BODY = 'Fix this';
const REVIEW_LEVEL_BODY = 'Cap the retries in utils/retry.ts:40';

/** A prior v3 document with one review-level comment and a reply. */
function priorReview(repository: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="" repository="${repository}">`,
    '  <comment author="reviewer-bot" severity="major" confidence="high">',
    `    <body>${REVIEW_LEVEL_BODY}</body>`,
    '    <category>design</category>',
    '    <reply>',
    '      <body>Agreed.</body>',
    '    </reply>',
    '  </comment>',
    '</review>',
    '',
  ].join('\n');
}

let repoDir: string | null = null;
let outputDir: string | null = null;
let serve: ServeProcess | null = null;

test.afterEach(async () => {
  serve?.kill();
  serve = null;
  await cleanupDesktop();
  for (const dir of [repoDir, outputDir]) {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
  repoDir = null;
  outputDir = null;
});

test('serve mode and the desktop application write the same document', async ({ page }) => {
  // A missing bundle means two different things. Locally it means the
  // developer has not packaged, and skipping is a kindness. In CI the
  // workflow packages before calling this, so a missing bundle means the
  // pipeline broke — and a silent skip there would retire the only check
  // that notices the two front ends drifting apart. The environment says
  // which situation this is.
  const bundle = findElectronBundle();
  if (process.env.SELF_REVIEW_REQUIRE_DESKTOP === '1') {
    expect(
      bundle,
      'SELF_REVIEW_REQUIRE_DESKTOP is set, so this comparison must run, but no ' +
        'packaged desktop bundle was found. Run `npm run package` before this suite.'
    ).toBeDefined();
  }
  test.skip(
    bundle === undefined,
    'No desktop bundle — run `npm run package` to compare against it.'
  );
  // Electron needs a window server even to render offscreen; the serve half
  // of this file does not.
  test.slow();

  repoDir = createTestRepo();
  outputDir = mkdtempSync(join(tmpdir(), 'self-review-equivalence-'));
  const servePath = join(outputDir, 'serve.xml');
  const desktopPath = join(outputDir, 'desktop.xml');
  const priorPath = join(outputDir, 'prior.xml');

  writeFileSync(join(repoDir, '.self-review.yaml'), `output-file: desktop.xml\n`);
  writeFileSync(priorPath, priorReview(repoDir));

  // ── Serve mode ──

  serve = await startServe(['--output', servePath, '--resume-from', priorPath], repoDir);
  await page.goto(serve.url);
  await page.locator('[data-testid^="file-entry-"]').first().waitFor({
    state: 'visible',
    timeout: 15_000,
  });
  // The count includes review-level comments, so it shows the resume has landed.
  await expect(page.locator('[data-testid="review-stats"]')).toHaveText('1');
  await triggerCommentIcon(page, COMMENTED_FILE, 5, 'new');
  await page.locator('[data-testid="comment-input"] textarea').fill(COMMENT_BODY);
  await page.locator('[data-testid="add-comment-btn"]').click();
  await page.locator('[data-testid="finish-review-btn"]').click();
  expect(await serve.waitForExit(20_000)).toBe(0);

  // ── The desktop application, over the same fixture ──

  const desktopPage = await launchApp(['-o', desktopPath, '--resume-from', priorPath], repoDir);
  await desktopPage.locator('[data-testid^="file-entry-"]').first().waitFor({
    state: 'visible',
    timeout: 30_000,
  });
  await expect(desktopPage.locator('[data-testid="review-stats"]')).toHaveText('1');
  await triggerCommentIcon(desktopPage, COMMENTED_FILE, 5, 'new');
  await desktopPage.locator('[data-testid="comment-input"] textarea').fill(COMMENT_BODY);
  await desktopPage.locator('[data-testid="add-comment-btn"]').click();
  await saveAndCloseApp();
  expect(getExitCode()).toBe(0);
  expect(getStderr()).toContain(`[main] Review written to ${desktopPath}`);

  // ── The comparison ──

  expect(existsSync(servePath)).toBe(true);
  expect(existsSync(desktopPath)).toBe(true);
  expect(existsSync(join(repoDir, 'desktop.xml'))).toBe(false);

  const served = readReviewDocument(servePath);
  const desktop = readReviewDocument(desktopPath);

  // Equal documents could both have dropped it.
  expect(toArray(served.review.comment).map(comment => comment.body)).toEqual([REVIEW_LEVEL_BODY]);

  // When each review was completed is the one legitimate difference: two
  // reviews taken minutes apart carry two times.
  expect(served.review['@_timestamp']).toBeTruthy();
  expect(desktop.review['@_timestamp']).toBeTruthy();
  expect(withoutTimestamp(served)).toEqual(withoutTimestamp(desktop));
});

/** The parsed document with only the review timestamp removed. */
function withoutTimestamp(document: XmlNode): XmlNode {
  const copy = JSON.parse(JSON.stringify(document)) as XmlNode;
  delete copy.review['@_timestamp'];
  return copy;
}
