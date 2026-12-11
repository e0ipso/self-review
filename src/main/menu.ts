// Native composition stays at the edge; template policy has no Electron globals.
import { app, Menu, shell, BrowserWindow } from 'electron';
import { createDesktopLocalization, type DesktopLocalization } from '../shared/localization';
import { IPC } from '../shared/ipc-channels';
import type { MenuPosition } from '../shared/window-chrome';
import { createMenuTemplate, type MenuState } from './menu-template';
import { runMenuAction } from './action-failure';

const DOCUMENTATION_URL = 'https://github.com/e0ipso/self-review#self-review-';
const REPOSITORY_URL = 'https://github.com/e0ipso/self-review';

// The application menu is a process-wide singleton, so its inputs are too.
let menuMessages: DesktopLocalization | null = null;
let menuState: MenuState | null = null;

function buildMenu(): void {
  const messages = menuMessages ?? createDesktopLocalization();
  const template = createMenuTemplate(
    { isMac: process.platform === 'darwin', isPackaged: app.isPackaged },
    {
      documentation: () =>
        runMenuAction(
          () => shell.openExternal(DOCUMENTATION_URL),
          () => console.error('[main] Could not open Documentation.')
        ),
      about: () =>
        runMenuAction(
          () => {
            BrowserWindow.getFocusedWindow()?.webContents.send(IPC.APP_SHOW_ABOUT);
          },
          () => console.error('[main] Could not show About.')
        ),
      command: command => {
        BrowserWindow.getFocusedWindow()?.webContents.send(IPC.WINDOW_MENU_COMMAND, command);
      },
    },
    messages,
    menuState
  );
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** macOS shows About as the native panel from the application menu. */
function setupAboutPanel(messages: DesktopLocalization): void {
  if (process.platform !== 'darwin') return;
  app.setAboutPanelOptions({
    applicationName: 'self-review',
    applicationVersion: app.getVersion(),
    copyright: '© 2026 Mateu Aguiló Bosch',
    credits: messages.t('GitHub-style PR review UI for local git diffs'),
    website: REPOSITORY_URL,
  });
}

export function setupMenu(messages = createDesktopLocalization()): void {
  menuMessages = messages;
  setupAboutPanel(messages);
  buildMenu();
}

/** Rebuilds the menu when the review's view state changes; identical reports are ignored. */
export function updateMenuState(state: MenuState): void {
  if (menuState && JSON.stringify(menuState) === JSON.stringify(state)) return;
  menuState = state;
  buildMenu();
}

/** Opens the application menu inside the window, for title bars that hide the menu bar. */
export function popupApplicationMenu(window: BrowserWindow, position: MenuPosition): void {
  Menu.getApplicationMenu()?.popup({ window, x: position.x, y: position.y });
}
