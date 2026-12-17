/**
 * Step definitions for Feature 11: Welcome Screen and Directory Mode.
 */
import { expect, test } from '@playwright/test';
import { createBdd, DataTable } from 'playwright-bdd';
import { mkdtempSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import {
  launchApp,
  cleanup,
  getPage,
  getElectronApp,
  setTestRepoDir,
  getTestRepoDir,
  readOutputFile,
  outputFileExists,
} from './app';

const { Given, When, Then, After } = createBdd();

/** Track the temporary directory path for toolbar assertions. */
let tempDirPath: string | null = null;

// ── Cleanup after every scenario ──

After(async () => {
  tempDirPath = null;
  await cleanup();
});

// ── Given: create a temporary directory with known files ──

Given('a temporary directory with the following files:', async ({}, table: DataTable) => {
  const dir = mkdtempSync(join(tmpdir(), 'self-review-dir-'));
  const rows = table.hashes();
  for (const row of rows) {
    const filePath = join(dir, row.file);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, row.content);
  }
  tempDirPath = dir;
  setTestRepoDir(dir);
});

Given('a temporary directory with a binary file {string}', async ({}, filename: string) => {
  const dir = mkdtempSync(join(tmpdir(), 'self-review-dir-'));
  const filePath = join(dir, filename);
  mkdirSync(dirname(filePath), { recursive: true });
  // Write a minimal PNG header (binary content)
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xde,
  ]);
  writeFileSync(filePath, pngHeader);
  tempDirPath = dir;
  setTestRepoDir(dir);
});

// ── When: launch with the directory path as a CLI arg ──

When('I launch self-review with the directory path', async () => {
  const dir = getTestRepoDir();
  // Launch from a non-git temp directory, passing the directory path as an arg.
  // The CWD must NOT be a git repo, so use the temp dir itself as cwd.
  await launchApp([dir], dir);
});

When('I enter an invalid remote URL and press Enter on the welcome screen', async () => {
  const field = getPage().getByRole('textbox', { name: 'GitHub PR or GitLab MR URL' });
  await field.fill('not a url');
  await field.press('Enter');
});

When('I change the Linux review window to right-to-left at 720 pixels wide', async () => {
  test.skip(process.platform !== 'linux', 'Only Linux uses the native title bar overlay.');
  const page = getPage();
  await expect(page.getByTestId('toolbar')).toBeVisible();
  await getElectronApp().evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setContentSize(720, 640)
  );
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(720);
  await page.locator('.self-review').evaluate(root => {
    root.closest('[dir]')!.setAttribute('dir', 'rtl');
    document.documentElement.dir = 'rtl';
  });
});

// ── Then: welcome screen assertions ──

Then('the welcome screen should be visible', async () => {
  const page = getPage();
  const welcome = page.locator('[data-testid="welcome-screen"]');
  await expect(welcome).toBeVisible({ timeout: 10000 });
});

Then('the welcome screen should not be visible', async () => {
  const page = getPage();
  const welcome = page.locator('[data-testid="welcome-screen"]');
  await expect(welcome).toHaveCount(0);
});

Then('the welcome screen should show the app title {string}', async ({}, title: string) => {
  const page = getPage();
  const welcome = page.locator('[data-testid="welcome-screen"]');
  await expect(welcome).toContainText(title);
});

Then('the welcome screen should describe directory mode', async () => {
  const page = getPage();
  const welcome = page.locator('[data-testid="welcome-screen"]');
  await expect(welcome).toContainText('Directory Mode');
});

Then('the welcome screen should offer a guide card with a Browse button', async () => {
  const welcome = getPage().getByTestId('welcome-screen');
  await expect(welcome.getByRole('heading', { name: 'Walkthrough Guide' })).toBeVisible();
  await expect(welcome.getByTestId('guide-browse-button')).toHaveText('Browse...');
  await expect(welcome.getByText('Git Mode')).toHaveCount(0);
});

Then('the welcome screen should associate the validation error with the URL field', async () => {
  const page = getPage();
  const alert = page.getByRole('alert');
  const field = page.getByRole('textbox', { name: 'GitHub PR or GitLab MR URL' });
  await expect(alert).toContainText('Not a recognized PR/MR URL');
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription((await alert.textContent())!);
});

Then(
  'the review controls and output filename should fit with the sidebar expanded and collapsed',
  async () => {
    const page = getPage();
    const toggle = page.getByTestId('file-tree-toggle');
    const finish = page.getByTestId('finish-review-btn');
    const output = page.getByTestId('output-path').getByText('review.xml', { exact: true });

    for (const expanded of ['true', 'false']) {
      if (expanded === 'false') await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', expanded);
      await expect
        .poll(() =>
          page.getByTestId('toolbar').evaluate(toolbar => {
            const overlay = (
              navigator as Navigator & {
                windowControlsOverlay?: { visible: boolean; getTitlebarAreaRect(): DOMRect };
              }
            ).windowControlsOverlay;
            if (!overlay?.visible) throw new Error('Linux title bar overlay must be visible');
            const area = overlay.getTitlebarAreaRect();
            const toolbarBounds = toolbar.getBoundingClientRect();
            const menu = document.querySelector('[data-testid="application-menu-btn"]')!;
            const toggle = document.querySelector('[data-testid="file-tree-toggle"]')!;
            return {
              toolbarOnClearSide: toolbarBounds.left >= area.left,
              menuClearOfToolbar: menu.getBoundingClientRect().left >= toolbarBounds.right,
              toggleClearOfOverlay: toggle.getBoundingClientRect().right <= area.right,
            };
          })
        )
        .toEqual({
          toolbarOnClearSide: true,
          menuClearOfToolbar: true,
          toggleClearOfOverlay: true,
        });
      await finish.click({ trial: true });
      await expect(output).toBeInViewport({ ratio: 1 });
      expect(await output.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(
        true
      );
    }
  }
);

// ── Then: toolbar shows directory path ──

Then('the toolbar should contain the directory path', async () => {
  const page = getPage();
  const toolbar = page.locator('[data-testid="toolbar"]');
  // The toolbar displays "Directory: <path>" for directory mode
  await expect(toolbar).toContainText('Directory:');
  if (tempDirPath) {
    await expect(toolbar).toContainText(tempDirPath);
  }
});

// ── Then: XML assertions for directory mode ──

Then('the XML should contain a {string} attribute', async ({}, attr: string) => {
  expect(outputFileExists()).toBe(true);
  const xmlContent = readOutputFile();
  expect(xmlContent).toContain(`${attr}="`);
});

Then('the XML should not contain a {string} attribute', async ({}, attr: string) => {
  expect(outputFileExists()).toBe(true);
  const xmlContent = readOutputFile();
  expect(xmlContent).not.toContain(`${attr}="`);
});

// ── Then: binary file indicator ──

Then(
  'the file section for {string} should show a binary file indicator',
  async ({}, filePath: string) => {
    const page = getPage();
    const section = page.locator(`[data-testid="file-section-${filePath}"]`);
    await expect(section).toBeVisible({ timeout: 10000 });
    // Previewable binary files (e.g. PNG) show a Raw/Rendered toggle instead of diff content
    await expect(section).toContainText(/Raw|Rendered|[Bb]inary/);
  }
);
