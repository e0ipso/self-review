import type { RendererRecovery } from './renderer-recovery';
import { BrowserWindow, nativeImage, nativeTheme } from 'electron';
import { installRendererContentPolicy } from './renderer-content-policy';
import { getAppIconPath } from './app-assets';
import { registerFindInPageForWindow } from './find-in-page';
import { windowChromeOptions } from './window-chrome';

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

export function createReviewWindow(onClose: (event: Electron.Event) => void): BrowserWindow {
  const icon = nativeImage.createFromPath(getAppIconPath());
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 720,
    minHeight: 480,
    // The renderer reports the review's theme once it loads; until then the OS appearance paints.
    ...windowChromeOptions(process.platform, nativeTheme.shouldUseDarkColors),
    ...(process.platform === 'linux' && !icon.isEmpty() && { icon }),
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: false,
      partition: 'self-review-renderer',
    },
  });
  registerFindInPageForWindow(window);
  installRendererContentPolicy(window.webContents, MAIN_WINDOW_WEBPACK_ENTRY);
  void window.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);
  window.on('close', onClose);
  return window;
}

/** Electron owns health detection; the recovery controller owns the native close decision. */
export function observeRendererHealth(window: BrowserWindow, recovery: RendererRecovery): void {
  window.on('unresponsive', () => recovery.failed('unresponsive'));
  window.on('responsive', () => recovery.responsive());
  window.webContents.on('render-process-gone', () => recovery.failed('crashed'));
  window.webContents.on('destroyed', () => recovery.failed('crashed'));
  window.webContents.on('did-finish-load', () => recovery.restored());
  window.on('closed', () => recovery.dispose());
}
