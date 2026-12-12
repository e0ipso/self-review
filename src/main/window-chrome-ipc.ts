import { nativeTheme, type BrowserWindow } from 'electron';
import { IPC } from '../shared/ipc-channels';
import type { MenuPosition } from '../shared/window-chrome';
import type { createIpcBoundary } from './ipc-boundary';
import type { MenuState, UndoMenuItem } from './menu-template';
import { popupApplicationMenu, updateMenuState, updateUndoMenu } from './menu';
import {
  applyWindowChrome,
  decodeMenuPosition,
  decodeUndoMenuState,
  decodeWindowChromeState,
} from './window-chrome';

/** Native effects of the chrome commands, replaceable in tests. */
export interface WindowChromeNative {
  platform: NodeJS.Platform;
  theme: () => Pick<Electron.NativeTheme, 'themeSource'>;
  updateMenu: (state: MenuState) => void;
  updateUndo: (deleted: UndoMenuItem) => void;
  popupMenu: (window: BrowserWindow, position: MenuPosition) => void;
}

const electronChrome: WindowChromeNative = {
  platform: process.platform,
  theme: () => nativeTheme,
  updateMenu: updateMenuState,
  updateUndo: updateUndoMenu,
  popupMenu: popupApplicationMenu,
};

export function registerWindowChromeHandlers(
  boundary: ReturnType<typeof createIpcBoundary>,
  native: WindowChromeNative = electronChrome
): void {
  boundary.onCommand(IPC.WINDOW_CHROME_STATE, decodeWindowChromeState, (event, state) => {
    const window = boundary.assertPeer(event);
    applyWindowChrome(window, native.theme(), native.platform, state);
    native.updateMenu({
      theme: state.theme,
      diffView: state.diffView,
      wordWrap: state.wordWrap,
      sidebarVisible: state.sidebarVisible,
      canFinish: state.canFinish,
    });
  });
  boundary.onCommand(IPC.WINDOW_UNDO_STATE, decodeUndoMenuState, (event, state) => {
    boundary.assertPeer(event);
    native.updateUndo(state.deleted);
  });
  boundary.onCommand(IPC.WINDOW_SHOW_APP_MENU, decodeMenuPosition, (event, position) => {
    native.popupMenu(boundary.assertPeer(event), position);
  });
}
