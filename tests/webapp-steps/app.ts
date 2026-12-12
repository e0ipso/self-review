/**
 * Webapp launcher for E2E tests.
 * Launches a Vite dev server and opens a Playwright browser page against it.
 * This replaces the Electron-based app.ts for testing the @self-review/react library.
 */
import { chromium, Browser, BrowserContext, Page } from '@playwright/test';
import { ChildProcess, spawn } from 'child_process';
import * as net from 'net';
import * as path from 'path';
import { triggerCommentIcon as openCommentComposer } from '../fixtures/comment-actions';

const VITE_CONFIG = path.resolve(__dirname, '../webapp/vite.config.ts');
const VITE_BIN = path.resolve(
  __dirname,
  '../../node_modules/.bin',
  process.platform === 'win32' ? 'vite.cmd' : 'vite'
);

let viteProcess: ChildProcess | null = null;
let viteUrl: string | null = null;
let browser: Browser | null = null;
let context: BrowserContext | null = null;
let appPage: Page | null = null;

/**
 * A port that is free right now. Each run serves its own checkout on its own
 * port: a fixed port would let parallel checkouts test each other's code.
 */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

/**
 * Start this run's Vite dev server, once per worker.
 */
export async function startViteServer(): Promise<string> {
  if (viteProcess && viteUrl) return viteUrl;

  const port = await freePort();
  const child = spawn(VITE_BIN, ['--config', VITE_CONFIG, '--port', String(port), '--strictPort'], {
    cwd: path.resolve(__dirname, '../..'),
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, NO_COLOR: '1' },
  });
  viteProcess = child;

  let stderrOutput = '';

  // Wait for the server to be ready
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Vite dev server did not start within 60s. stderr: ${stderrOutput}`));
    }, 60000);

    const onData = (data: Buffer) => {
      const text = data.toString();
      stderrOutput += text;
      if (text.includes(`localhost:${port}`)) {
        clearTimeout(timeout);
        resolve();
      }
    };

    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);

    child.on('error', err => {
      clearTimeout(timeout);
      reject(err);
    });

    child.on('close', code => {
      clearTimeout(timeout);
      if (viteProcess === child) {
        viteProcess = null;
        viteUrl = null;
      }
      if (code !== null && code !== 0) {
        reject(new Error(`Vite exited with code ${code}. stderr: ${stderrOutput}`));
      }
    });
  });

  viteUrl = `http://localhost:${port}`;
  return viteUrl;
}

/**
 * Stop this run's Vite dev server. Servers this run did not start are left alone.
 */
export function stopViteServer(): void {
  viteProcess?.kill();
  viteProcess = null;
  viteUrl = null;
}

/**
 * Launch the webapp in a browser. Starts Vite if needed.
 * @param queryParams Optional URL query parameters (e.g., { categories: 'commenting' })
 */
export async function launchWebapp(queryParams: Record<string, string> = {}): Promise<Page> {
  const baseUrl = await startViteServer();

  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-setuid-sandbox', '--disable-gpu'],
  });
  context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  appPage = await context.newPage();

  const params = new URLSearchParams(queryParams);
  const url = params.toString() ? `${baseUrl}?${params}` : baseUrl;

  await appPage.goto(url);
  await appPage.waitForLoadState('domcontentloaded');

  // Wait for the ReviewPanel to render
  if (queryParams.fixture === 'empty') {
    await appPage
      .locator('[data-testid="empty-diff-help"]')
      .waitFor({ state: 'visible', timeout: 15000 });
  } else {
    await appPage
      .locator('[data-testid^="file-entry-"]')
      .first()
      .waitFor({ state: 'visible', timeout: 15000 });
  }

  return appPage;
}

/**
 * Cleanup: close browser but keep Vite running for speed.
 */
export async function cleanup(): Promise<void> {
  if (context) {
    await context.close().catch(() => {});
    context = null;
  }
  if (browser) {
    await browser.close().catch(() => {});
    browser = null;
  }
  appPage = null;
}

/**
 * Stop everything including the Vite server.
 */
export async function cleanupAll(): Promise<void> {
  await cleanup();
  stopViteServer();
}

export function getPage(): Page {
  if (!appPage) throw new Error('Webapp not launched or no page available');
  return appPage;
}

/**
 * Trigger the icon-based comment on a specific line of the webapp page.
 * The gesture itself is shared with the other e2e projects.
 */
export async function triggerCommentIcon(
  filePath: string,
  line: number,
  side: 'old' | 'new'
): Promise<void> {
  await openCommentComposer(getPage(), filePath, line, side);
}
