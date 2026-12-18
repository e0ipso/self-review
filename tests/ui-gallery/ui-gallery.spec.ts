/**
 * A fixed gallery of the review interface, for judging its look across changes.
 *
 * The same scenarios render in light and dark, through the Electron renderer
 * and through serve mode in Chromium, so two runs of this file can be compared
 * picture by picture. The theme comes from each fixture's `.self-review.yaml`
 * rather than from toolbar clicks, so the gallery does not depend on where the
 * toolbar puts its controls.
 *
 * Needs `npm run package` (Electron) and `npm run build --workspace
 * @self-review/serve` (serve). Pictures go to UI_GALLERY_DIR, default
 * `test-results/ui-gallery`. With UI_GALLERY_WINDOW=1 on a sway session, the
 * overview also captures the whole Electron window, title bar included, with
 * grim.
 *
 * Usage:
 *   npm run ui:gallery
 */
import { expect, test, _electron as electron } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { triggerCommentIcon } from '../fixtures/comment-actions';
import { electronArguments, electronExecutable } from '../fixtures/electron-app';
import { startServe, type ServeProcess } from '../serve/serve-process';
import {
  createAIReviewFixture,
  createCodeReviewFixture,
  createPlanReviewFixture,
} from '../screenshots/screenshot-fixtures';

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];
const VIEWPORT = { width: 1280, height: 800 };
const NARROW_VIEWPORT = { width: 720, height: VIEWPORT.height };
const OUT_DIR = path.resolve(process.env.UI_GALLERY_DIR ?? 'test-results/ui-gallery');
const CHROMIUM_FLAGS = ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'];

const GUIDE_XML = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<guide xmlns="urn:self-review-guide:v2">',
  '  <overview>Login gains structured logging and a configurable session length. Start with the',
  '  login flow, then the configuration it reads.</overview>',
  '  <group name="Login flow">',
  '    <rationale>The behavior change a reviewer should judge first.</rationale>',
  '    <slice path="src/auth/login.ts">',
  '      <description>Logs attempts and creates sessions.</description>',
  '      <note line="1">',
  '        <text>The logger and session helpers are new imports.</text>',
  '        <check>Confirm each import is used below</check>',
  '      </note>',
  '    </slice>',
  '  </group>',
  '  <group name="Configuration">',
  '    <rationale>Values the login flow now depends on.</rationale>',
  '    <slice path="src/config.ts"><description>Adds the session length setting.</description></slice>',
  '  </group>',
  '</guide>',
].join('\n');

const cleanups: Array<() => void | Promise<void>> = [];

test.afterEach(async () => {
  while (cleanups.length > 0) await cleanups.pop()?.();
});

function shotPath(host: string, theme: Theme, name: string): string {
  const dir = path.join(OUT_DIR, host);
  mkdirSync(dir, { recursive: true });
  return path.join(dir, `${name}-${theme}.png`);
}

function setTheme(repoDir: string, theme: Theme, extra: string[] = []): void {
  appendFileSync(
    path.join(repoDir, '.self-review.yaml'),
    ['', `theme: ${theme}`, ...extra, ''].join('\n')
  );
}

function removeLater(dir: string): void {
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

async function capture(page: Page, file: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: file, animations: 'disabled', caret: 'hide' });
}

async function waitForFiles(page: Page): Promise<void> {
  await page
    .locator('[data-testid^="file-entry-"]')
    .first()
    .waitFor({ state: 'visible', timeout: 20_000 });
}

async function launchElectron(args: string[], cwd: string, waitFiles = true): Promise<Page> {
  const app: ElectronApplication = await electron.launch({
    executablePath: electronExecutable,
    args: electronArguments(args, CHROMIUM_FLAGS),
    cwd,
    env: { ...process.env, NODE_ENV: 'test' },
  });
  cleanups.push(async () => {
    try {
      const page = await app.firstWindow();
      await page.evaluate(() => {
        (
          window as unknown as { electronAPI: { discardAndQuit(): void } }
        ).electronAPI.discardAndQuit();
      });
    } catch {
      // The app may already have exited.
    }
    await app.close().catch((): void => undefined);
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  await sizeWindow(page, app.process().pid ?? -1, VIEWPORT);
  if (waitFiles) await waitForFiles(page);
  return page;
}

const windowPids = new WeakMap<Page, number>();

async function sizeWindow(page: Page, pid: number, viewport: typeof VIEWPORT): Promise<void> {
  // A tiling compositor would stretch the window, so the gallery floats it at the
  // gallery size; the page then lays out against the real window, title bar and
  // window controls included. Without sway, the viewport is emulated instead.
  if (process.env.UI_GALLERY_WINDOW === '1' && (await floatWindow(pid, viewport))) {
    windowPids.set(page, pid);
    await page.waitForFunction(
      size => window.innerWidth === size.width && window.innerHeight === size.height,
      viewport
    );
  } else {
    windowPids.delete(page);
    await page.setViewportSize(viewport);
  }
}

/** The sway IPC socket: the session's, or the only one in the runtime directory. */
function swaySocket(): string | undefined {
  if (process.env.SWAYSOCK) return process.env.SWAYSOCK;
  const runtime = process.env.XDG_RUNTIME_DIR;
  if (!runtime) return undefined;
  const socket = readdirSync(runtime).find(name => /^sway-ipc\..*\.sock$/.test(name));
  return socket ? path.join(runtime, socket) : undefined;
}

type SwayNode = {
  id?: number;
  pid?: number;
  rect?: { x: number; y: number; width: number; height: number };
  nodes?: SwayNode[];
  floating_nodes?: SwayNode[];
};

function swaymsg(socket: string, args: string[]): string {
  return execFileSync('swaymsg', ['-s', socket, ...args], { encoding: 'utf8' });
}

/** The sway container of a process's window: Electron draws from a child process. */
function findSwayWindow(socket: string, pid: number): SwayNode | undefined {
  const tree = JSON.parse(swaymsg(socket, ['-t', 'get_tree', '-r'])) as SwayNode;
  let children = '';
  try {
    children = execFileSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' });
  } catch {
    // pgrep exits 1 when the process has no children.
  }
  const pids = new Set([pid, ...children.split(/\s+/).filter(Boolean).map(Number)]);
  const stack: SwayNode[] = [tree];
  while (stack.length > 0) {
    const node = stack.pop() as SwayNode;
    if (node.pid !== undefined && pids.has(node.pid) && node.rect) return node;
    stack.push(...(node.nodes ?? []), ...(node.floating_nodes ?? []));
  }
  return undefined;
}

/**
 * Float the app's window at the gallery size. The window maps a moment after
 * Electron reports it, so this polls for it. False when sway or the window is
 * missing.
 */
async function floatWindow(pid: number, { width, height }: typeof VIEWPORT): Promise<boolean> {
  const socket = swaySocket();
  if (socket === undefined) return false;
  try {
    let node: SwayNode | undefined;
    for (let attempt = 0; attempt < 50 && node?.id === undefined; attempt++) {
      node = findSwayWindow(socket, pid);
      if (node?.id === undefined) await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (node?.id === undefined) {
      console.error(`ui-gallery: no sway window for pid ${pid}; emulating the viewport`);
      return false;
    }
    swaymsg(socket, [
      `[con_id=${node.id}]`,
      `floating enable, resize set ${width} ${height}, move position center, focus`,
    ]);
    return true;
  } catch (error) {
    console.error(`ui-gallery: could not float the window: ${(error as Error).message}`);
    return false;
  }
}

/**
 * Capture the whole native window, title bar included, from the sway
 * compositor. Optional: without sway, or when the window is not found, the
 * gallery goes on without this picture.
 */
function captureWindow(page: Page, file: string): void {
  const pid = windowPids.get(page);
  const socket = swaySocket();
  if (pid === undefined || socket === undefined) return;
  try {
    const rect = findSwayWindow(socket, pid)?.rect;
    if (!rect) {
      console.error(`ui-gallery: no sway window for pid ${pid}; skipped ${path.basename(file)}`);
      return;
    }
    execFileSync('grim', ['-g', `${rect.x},${rect.y} ${rect.width}x${rect.height}`, file]);
  } catch (error) {
    console.error(`ui-gallery: window capture skipped: ${(error as Error).message}`);
  }
}

async function launchServe(args: string[], cwd: string, page: Page): Promise<void> {
  const serve: ServeProcess = await startServe(args, cwd);
  cleanups.push(() => serve.kill());
  await page.setViewportSize(VIEWPORT);
  await page.goto(serve.url);
  await waitForFiles(page);
}

/** Scenarios shared by both hosts, in a resumed AI review. */
async function reviewScenarios(page: Page, host: string, theme: Theme): Promise<void> {
  await capture(page, shotPath(host, theme, '01-overview'));
  if (host === 'electron') captureWindow(page, shotPath(host, theme, '00-window'));

  await page.locator('[data-testid="file-entry-src/auth/login.ts"]').click();
  await page.locator('[data-testid="file-section-src/auth/login.ts"]').scrollIntoViewIfNeeded();
  await capture(page, shotPath(host, theme, '02-comment-thread'));

  // Mid-file: code under the toolbar and under the stuck file header.
  await page
    .locator('[data-scroll-container="diff"]')
    .evaluate(scroller => scroller.scrollBy({ top: 160, behavior: 'instant' }));
  await capture(page, shotPath(host, theme, '11-scrolled'));
  if (host === 'electron') captureWindow(page, shotPath(host, theme, '11-scrolled-window'));

  await triggerCommentIcon(page, 'src/config.ts', 4, 'new');
  await page
    .locator('[data-testid="comment-input"] .w-md-editor-text-input')
    .first()
    .fill('Should the session length be validated here?');
  await capture(page, shotPath(host, theme, '03-composer'));
  await page.keyboard.press('Escape');

  await page.locator('[data-testid="file-search"]').fill('auth');
  await capture(page, shotPath(host, theme, '04-file-filter'));
  await page.locator('[data-testid="file-search"]').fill('');

  await page
    .locator('[data-testid="file-section-src/auth/login.ts"]')
    .getByRole('button', { name: 'Delete' })
    .first()
    .click();
  await page.getByTestId('deletion-undo-btn').waitFor({ state: 'visible' });
  await capture(page, shotPath(host, theme, '09-undo-notice'));
  await page.locator('body').click({ position: { x: 640, y: 20 } });
  await page.keyboard.press('Control+z');
  // Sooner than the offer expires, so only the shortcut can remove it.
  await page.getByTestId('deletion-undo-btn').waitFor({ state: 'detached', timeout: 5_000 });

  if (host === 'electron') {
    await page.keyboard.press('Control+f');
    await page.getByRole('textbox', { name: 'Find in page' }).fill('session');
    await page.keyboard.press('Enter');
    await page.getByTestId('find-bar').getByRole('status').filter({ hasText: /of/ }).waitFor();
    await capture(page, shotPath(host, theme, '10-find-bar'));
    captureWindow(page, shotPath(host, theme, '10-find-bar-window'));
  }
}

for (const theme of THEMES) {
  test(`electron review (${theme})`, async () => {
    const { repoDir, xmlPath } = createAIReviewFixture();
    removeLater(repoDir);
    setTheme(repoDir, theme);
    const page = await launchElectron(['--resume-from', xmlPath], repoDir);
    await reviewScenarios(page, 'electron', theme);
  });

  test(`electron guide and unified (${theme})`, async () => {
    const repoDir = createCodeReviewFixture();
    removeLater(repoDir);
    setTheme(repoDir, theme, ['diff-view: unified']);
    // A guide pins its diff, so commit the changes; the gallery settings stay uncommitted.
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: repoDir, encoding: 'utf8' });
    git('add', '-A', '--', '.', ':(exclude).self-review.yaml');
    git('commit', '-qm', 'Gallery changes');
    const [base, head] = git('rev-parse', 'HEAD~1', 'HEAD').trim().split('\n');
    const guide = GUIDE_XML.replace('<guide ', `<guide base-sha="${base}" head-sha="${head}" `);
    writeFileSync(path.join(repoDir, 'review.guide.xml'), guide);
    const page = await launchElectron(['review.guide.xml'], repoDir);
    await page.getByTestId('guide-chapter-stage').waitFor();
    await capture(page, shotPath('electron', theme, '05-guide-chapter'));
    await page
      .getByRole('navigation', { name: 'Chapter navigation' })
      .getByRole('button', { name: 'Journey' })
      .click();
    await page.getByTestId('guide-journey-sheet').and(page.locator('[data-open="true"]')).waitFor();
    await capture(page, shotPath('electron', theme, '05-guide-journey'));
    await page.keyboard.press('Escape');
    await page.locator('[data-testid="file-entry-src/auth/login.ts"]').click();
    await capture(page, shotPath('electron', theme, '06-unified'));

    await sizeWindow(page, windowPids.get(page) ?? -1, NARROW_VIEWPORT);
    const finish = page.getByTestId('finish-review-btn');
    await expect(finish).toBeInViewport({ ratio: 1 });
    await finish.click({ trial: true });
    const output = page.getByTestId('output-path').getByText('review.xml', { exact: true });
    await expect(output).toBeInViewport({ ratio: 1 });
    expect(await output.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.getByRole('button', { name: 'More review controls' }).click();
    await capture(page, shotPath('electron', theme, '12-narrow-toolbar'));
    captureWindow(page, shotPath('electron', theme, '12-narrow-toolbar-window'));
  });

  test(`electron rendered markdown (${theme})`, async () => {
    const repoDir = createPlanReviewFixture();
    removeLater(repoDir);
    writeFileSync(path.join(repoDir, '.self-review.yaml'), '');
    setTheme(repoDir, theme);
    const page = await launchElectron([], repoDir);
    await page.locator('[data-testid="file-entry-plan.md"]').click();
    await page.locator('[data-testid="file-header-plan.md"] [aria-label="Rendered view"]').click();
    await page.locator('.rendered-markdown-view').first().waitFor({ state: 'visible' });
    await capture(page, shotPath('electron', theme, '07-rendered-markdown'));
  });

  test(`electron empty diff (${theme})`, async () => {
    const repoDir = createCodeReviewFixture();
    removeLater(repoDir);
    setTheme(repoDir, theme);
    // Commit everything, the theme setting included, so nothing is left to review.
    execFileSync('git', ['add', '-A'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'Everything reviewed'], { cwd: repoDir, stdio: 'ignore' });
    const page = await launchElectron([], repoDir, false);
    await page.waitForLoadState('load');
    await capture(page, shotPath('electron', theme, '08-empty'));
  });

  test(`electron Welcome (${theme})`, async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'self-review-welcome-'));
    removeLater(dir);
    setTheme(dir, theme);
    const page = await launchElectron([], dir, false);
    await expect(page.getByTestId('welcome-screen')).toBeVisible();
    await capture(page, shotPath('electron', theme, '13-welcome'));
    captureWindow(page, shotPath('electron', theme, '13-welcome-window'));
  });

  test(`serve review (${theme})`, async ({ page }) => {
    const { repoDir, xmlPath } = createAIReviewFixture();
    removeLater(repoDir);
    setTheme(repoDir, theme);
    await launchServe(['--resume-from', xmlPath], repoDir, page);
    await reviewScenarios(page, 'serve', theme);
  });
}
