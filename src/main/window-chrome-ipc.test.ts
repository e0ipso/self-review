import type { BrowserWindow, IpcMainEvent } from 'electron';
import { expect, it, vi } from 'vitest';
vi.mock('electron', () => ({ nativeTheme: {}, app: {}, Menu: {}, shell: {}, BrowserWindow: {} }));
import { IPC } from '../shared/ipc-channels';
import { createIpcBoundary } from './ipc-boundary';
import { registerWindowChromeHandlers } from './window-chrome-ipc';

function setup() {
  const listeners: Record<string, (event: IpcMainEvent, ...args: unknown[]) => void> = {};
  const contents = { isDestroyed: () => false, mainFrame: {} };
  const window = {
    isDestroyed: () => false,
    webContents: contents,
    setBackgroundColor: vi.fn(),
    setTitleBarOverlay: vi.fn(),
    setRepresentedFilename: vi.fn(),
  } as unknown as BrowserWindow;
  const boundary = createIpcBoundary(
    {
      on: (channel: string, listener: (event: IpcMainEvent, ...args: unknown[]) => void) => {
        listeners[channel] = listener;
      },
      handle: vi.fn(),
    } as never,
    () => window
  );
  const native = {
    platform: 'linux' as const,
    theme: () => theme,
    updateMenu: vi.fn(),
    updateUndo: vi.fn(),
    popupMenu: vi.fn(),
  };
  const theme = { themeSource: 'system' as Electron.NativeTheme['themeSource'] };
  registerWindowChromeHandlers(boundary, native);
  const peer = { sender: contents, senderFrame: contents.mainFrame } as unknown as IpcMainEvent;
  return { listeners, window, native, theme, peer };
}

it('applies the reported chrome state and mirrors it into the menu', () => {
  const { listeners, window, native, theme, peer } = setup();
  listeners[IPC.WINDOW_CHROME_STATE](peer, {
    theme: 'light',
    dark: false,
    diffView: 'split',
    wordWrap: true,
    sidebarVisible: false,
    canFinish: true,
    representedPath: null,
  });
  expect(theme.themeSource).toBe('light');
  expect(window.setTitleBarOverlay).toHaveBeenCalledOnce();
  expect(native.updateMenu).toHaveBeenCalledWith({
    theme: 'light',
    diffView: 'split',
    wordWrap: true,
    sidebarVisible: false,
    canFinish: true,
  });
});

it('ignores malformed chrome state and requests from other frames', () => {
  const { listeners, native, theme, peer } = setup();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    listeners[IPC.WINDOW_CHROME_STATE](peer, { theme: 'neon' });
    listeners[IPC.WINDOW_CHROME_STATE]({ sender: {}, senderFrame: {} } as unknown as IpcMainEvent, {
      theme: 'dark',
      dark: true,
      diffView: 'split',
      wordWrap: true,
      sidebarVisible: true,
      canFinish: true,
      representedPath: null,
    });
    expect(theme.themeSource).toBe('system');
    expect(native.updateMenu).not.toHaveBeenCalled();
  } finally {
    error.mockRestore();
  }
});

it('pops the application menu at the requested window point', () => {
  const { listeners, window, native, peer } = setup();
  listeners[IPC.WINDOW_SHOW_APP_MENU](peer, { x: 10, y: 52 });
  expect(native.popupMenu).toHaveBeenCalledWith(window, { x: 10, y: 52 });
});

it('mirrors what Undo can restore and refuses anything else', () => {
  const { listeners, native, peer } = setup();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    listeners[IPC.WINDOW_UNDO_STATE](peer, { deleted: 'comment' });
    listeners[IPC.WINDOW_UNDO_STATE](peer, { deleted: null });
    listeners[IPC.WINDOW_UNDO_STATE](peer, { deleted: 'file' });
    listeners[IPC.WINDOW_UNDO_STATE]({ sender: {}, senderFrame: {} } as unknown as IpcMainEvent, {
      deleted: 'reply',
    });
    expect(native.updateUndo.mock.calls).toEqual([['comment'], [null]]);
  } finally {
    error.mockRestore();
  }
});
