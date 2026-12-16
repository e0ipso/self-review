// npm run record:demo requires ffmpeg with drawtext and VP9 support.
import { tmpdir } from 'node:os';
import { buildRetryStack } from './retry-stack';
import { _electron as electron, expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { electronArguments, electronExecutable } from '../fixtures/electron-app';
import { triggerCommentIcon } from '../fixtures/comment-actions';
import { createCodeReviewFixture } from '../screenshots/screenshot-fixtures';

// ── Cursor overlay ──────────────────────────────────────────
/** Inject a visible cursor dot that follows mouse movements. */
async function injectCursor(page: Page): Promise<void> {
  await page.evaluate(() => {
    const cursor = document.createElement('div');
    cursor.id = '__pw-cursor';
    Object.assign(cursor.style, {
      position: 'fixed',
      zIndex: '2147483647',
      width: '20px',
      height: '20px',
      borderRadius: '50%',
      background: 'rgba(255, 80, 80, 0.7)',
      border: '2px solid rgba(255, 255, 255, 0.9)',
      boxShadow: '0 0 6px rgba(0,0,0,0.35)',
      pointerEvents: 'none',
      transform: 'translate(-50%, -50%)',
      transition: 'left 0.08s ease-out, top 0.08s ease-out, scale 0.1s',
      left: '-100px',
      top: '-100px',
    });
    document.body.appendChild(cursor);

    document.addEventListener(
      'mousemove',
      e => {
        cursor.style.left = e.clientX + 'px';
        cursor.style.top = e.clientY + 'px';
      },
      true
    );

    document.addEventListener(
      'mousedown',
      () => {
        cursor.style.scale = '0.7';
      },
      true
    );
    document.addEventListener(
      'mouseup',
      () => {
        cursor.style.scale = '1';
      },
      true
    );
  });
}

// ── Helpers ──────────────────────────────────────────────────

/** Human-paced delay. */
async function pause(page: Page, ms = 800): Promise<void> {
  await page.waitForTimeout(ms);
}

/** Move mouse visibly to the center of an element, then click. */
async function humanClick(page: Page, locator: ReturnType<Page['locator']>): Promise<void> {
  const box = await locator.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
    await pause(page, 200);
  }
  await locator.click();
}

const docs = join(__dirname, '../../docs');

async function record(cwd: string, args: string[], perform: (page: Page) => Promise<void>) {
  const size = { width: 1280, height: 800 };
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: electronArguments(args),
    cwd,
    env: { ...process.env, NODE_ENV: 'test' },
    recordVideo: { dir: test.info().outputPath('clips'), size },
  });
  const page = await app.firstWindow();
  const proc = app.process();
  const video = page.video()!;
  try {
    page.setDefaultTimeout(8000);
    await page.setViewportSize(size);
    await page.locator('[data-testid^="file-entry-"]').first().waitFor();
    await injectCursor(page);
    await pause(page, 4200);
    await perform(page);
  } finally {
    if (!page.isClosed()) {
      // Electron can exit before the bridge call returns.
      await page
        .evaluate(() => {
          (window as any).electronAPI.discardAndQuit();
        })
        .catch(() => {});
    }
    await expect.poll(() => proc.exitCode).toBe(0);
  }
  const clip = (await video.path()) + '.ready.webm';
  await video.saveAs(clip);
  return clip;
}

function publish(name: string, clips: { path: string; label: string; caption: string }[]) {
  // Skip Electron startup and put the captions outside the app so no code is obscured.
  const filters = clips.map(
    ({ label, caption }, i) =>
      `[${i}:v]setpts=(PTS-STARTPTS)/1.15,fps=25,pad=iw:ih+72:0:72:0x101827,` +
      `drawtext=text='${label}':fontsize=22:fontcolor=0x70e2cc:x=28:y=25,` +
      `drawtext=text='${caption}':fontsize=22:fontcolor=white:x=w-tw-28:y=25[v${i}]`
  );
  filters.push(clips.map((_, i) => `[v${i}]`).join('') + `concat=n=${clips.length}:v=1:a=0[out]`);
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    ...clips.flatMap(clip => ['-ss', '3.8', '-i', clip.path]),
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[out]',
    '-c:v',
    'libvpx-vp9',
    '-threads',
    '4',
    '-row-mt',
    '1',
    '-deadline',
    'realtime',
    '-speed',
    '5',
    '-crf',
    '22',
    '-b:v',
    '0',
    join(docs, name),
  ]);
}

test('Record demo', async () => {
  const repo = createCodeReviewFixture();
  try {
    const path = await record(repo, [], async page => {
      const file = 'src/auth/login.ts';
      const click = (id: string) => humanClick(page, page.getByTestId(id));
      await click('file-entry-' + file);
      await pause(page, 1400);
      await triggerCommentIcon(page, file, 9, 'new');
      const input = page.getByTestId('comment-input');
      await pause(page);
      await input
        .locator('.w-md-editor-text-input')
        .pressSequentially('Keep usernames out of the logs.', { delay: 55 });
      await click('add-suggestion-btn');
      await pause(page);
      const proposed = input.getByTestId('suggestion-proposed').locator('textarea');
      await proposed.fill('');
      await proposed.pressSequentially('      logger.warn("Login failed: user not found");', {
        delay: 40,
      });
      await pause(page);
      await click('add-comment-btn');
      const suggestion = page.getByTestId('suggestion-block');
      await suggestion.waitFor();
      await suggestion.scrollIntoViewIfNeeded();
      await page.mouse.move(160, 520, { steps: 20 });
      await page.locator('#__pw-cursor').evaluate(el => (el.style.visibility = 'hidden'));
      await pause(page, 1300);
      await page.screenshot({ path: join(docs, 'screenshot.png') });
      await page.locator('#__pw-cursor').evaluate(el => (el.style.visibility = 'visible'));
      await pause(page, 1300);
      await click('file-entry-docs/architecture.md');
      await pause(page);
      await humanClick(
        page,
        page.getByTestId('file-header-docs/architecture.md').getByLabel('Rendered view')
      );
      await page.locator('.rendered-markdown-view').waitFor();
      await pause(page, 2000);
      await click('viewed-docs/architecture.md');
      await pause(page, 1200);
      await Promise.all([page.waitForEvent('close'), click('finish-review-btn')]);
    });
    expect(readFileSync(join(repo, 'review.xml'), 'utf8')).toContain('Keep usernames out');
    publish('demo-recording.webm', [
      {
        path,
        label: 'SELF-REVIEW',
        caption: 'Suggest a change inline. Finish Review saves your feedback to review.xml.',
      },
    ]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('Record Self Review Guide across a stack', async () => {
  test.setTimeout(240_000);
  const repo = mkdtempSync(join(tmpdir(), 'order-service-'));
  try {
    buildRetryStack(repo);
    const policy = await record(
      repo,
      ['-o', 'policy.review.xml', 'main..orders-stack/01-policy'],
      async page => {
        const dock = page.getByRole('navigation', { name: 'Chapter navigation' });
        await page.getByTestId('guide-chapter-stage').waitFor();
        await pause(page, 1800);
        await page.screenshot({ path: join(docs, 'guide.png') });
        await humanClick(
          page,
          page.getByRole('checkbox', {
            name: 'Confirm the documented retry statuses match this list',
          })
        );
        await pause(page, 1800);
        await humanClick(page, page.getByTestId('viewed-retry.ts'));
        await pause(page, 1800);
        await humanClick(page, dock.getByRole('button', { name: 'Journey' }));
        await page
          .getByTestId('guide-journey-sheet')
          .and(page.locator('[data-open="true"]'))
          .waitFor();
        await pause(page, 3000);
        await page.keyboard.press('Escape');
        await pause(page, 1200);
      }
    );
    const client = await record(
      repo,
      ['-o', 'client.review.xml', 'orders-stack/01-policy..orders-stack/02-client'],
      async page => {
        await page.getByTestId('guide-chapter-stage').waitFor();
        await pause(page, 1800);
        await humanClick(page, page.getByTestId('file-entry-client.ts'));
        await pause(page, 2500);
        await humanClick(
          page,
          page
            .getByRole('navigation', { name: 'Chapter navigation' })
            .getByRole('button', { name: 'Next chapter' })
        );
        await pause(page, 1300);
        await humanClick(
          page,
          page.getByTestId('file-header-orders.md').getByLabel('Rendered view')
        );
        await page.locator('.rendered-markdown-view').waitFor();
        await pause(page, 3200);
      }
    );
    publish('guide-recording.webm', [
      {
        path: policy,
        label: 'SELF REVIEW GUIDE    /    STACK 1 OF 2',
        caption: 'Start with the retry policy. Check its limits in the tests.',
      },
      {
        path: client,
        label: 'SELF REVIEW GUIDE    /    STACK 2 OF 2',
        caption: 'The next diff has its own guide. Follow the policy into the client.',
      },
    ]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
