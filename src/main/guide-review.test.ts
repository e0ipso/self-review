import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { expect, it, vi } from 'vitest';
import type { BrowserWindow, IpcMain } from 'electron';
import { DEFAULT_CONFIG } from '../../packages/react/src/config-defaults';
import { IPC } from '../shared/ipc-channels';
import { createDesktopSession } from './desktop-session';
import { openGuideReview } from './guide-opening';
import { registerGuideReviewHandlers } from './guide-review';
import { createIpcBoundary } from './ipc-boundary';
import { bindDesktopReviewOperations } from './review-operations';

vi.mock('./guide-opening', () => ({ openGuideReview: vi.fn() }));

it('refuses a guide path its own dialog did not return without opening it', async () => {
  const root = await mkdtemp(join(tmpdir(), 'welcome-guide-'));
  try {
    const guidePath = join(root, 'review.guide.xml');
    await writeFile(guidePath, '<guide/>');
    const handlers: Record<string, (...args: unknown[]) => unknown> = {};
    const register = (name: string, callback: (...args: unknown[]) => unknown) => {
      handlers[name] = callback;
    };
    const frame = {};
    const sender = { mainFrame: frame, isDestroyed: () => false, send: vi.fn() };
    const window = {
      webContents: sender,
      isDestroyed: () => false,
      once: vi.fn(),
      removeListener: vi.fn(),
    } as unknown as BrowserWindow;
    const desktop = createDesktopSession(root);
    desktop.review.diffData = { source: { type: 'welcome' }, files: [] };
    desktop.review.config = { ...DEFAULT_CONFIG, ignore: [] };
    registerGuideReviewHandlers({
      desktop,
      boundary: createIpcBoundary(
        { on: register, handle: register } as unknown as IpcMain,
        () => window
      ),
      review: bindDesktopReviewOperations(desktop.review),
      presentation: { confirmPayload: vi.fn(async () => true) },
      pickGuide: vi.fn(async () => guidePath),
    });

    expect(
      await handlers[IPC.REVIEW_START_GUIDE]({ sender, senderFrame: frame }, guidePath)
    ).toEqual({ ok: false, error: 'Choose the guide using Browse first.' });
    expect(openGuideReview).not.toHaveBeenCalled();
    expect(desktop.review.diffData?.source.type).toBe('welcome');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
