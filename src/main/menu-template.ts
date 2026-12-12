import type { MenuItemConstructorOptions } from 'electron';
import { createDesktopLocalization, type DesktopLocalization } from '../shared/localization';
import type {
  MenuCommand,
  UndoCommand,
  UndoMenuState,
  WindowChromeState,
} from '../shared/window-chrome';

export interface MenuActions {
  documentation: () => void | Promise<void>;
  about: () => void | Promise<void>;
  /** Forwards a review command to the focused review window. */
  command: (command: MenuCommand) => void;
  /** Forwards Edit › Undo to the focused review window while it can restore feedback. */
  undo: (command: UndoCommand) => void;
}

/** What Edit › Undo restores, or null for the native text Undo. */
export type UndoMenuItem = UndoMenuState['deleted'];

/** Review state the menu mirrors. Null until the review window reports it. */
export type MenuState = Pick<
  WindowChromeState,
  'theme' | 'diffView' | 'wordWrap' | 'sidebarVisible' | 'canFinish'
>;

/**
 * Undo restores deleted feedback while that is possible, and is the native text Undo otherwise.
 * Linux leaves Ctrl+Z unregistered, so a focused text field keeps its own undo and the review
 * handles the key itself. The macOS key equivalent always reaches the menu, so the review
 * decides there between text undo and restoring.
 */
function undoItem(
  isMac: boolean,
  t: DesktopLocalization['t'],
  actions: MenuActions,
  undo: UndoMenuItem
): MenuItemConstructorOptions {
  if (!undo) return { role: 'undo' };
  return {
    label: t(undo === 'comment' ? 'Undo Delete Comment' : 'Undo Delete Reply'),
    accelerator: 'CmdOrCtrl+Z',
    ...(!isMac && { registerAccelerator: false }),
    click: (_item, _window, event) =>
      actions.undo(event?.triggeredByAccelerator ? 'shortcut' : 'restore'),
  };
}

/**
 * Electron's default Edit menu, with an Undo item that can restore deleted feedback and the
 * review's Find. Linux leaves Ctrl+F unregistered: the review window handles the key itself.
 */
function editMenu(
  isMac: boolean,
  { t }: DesktopLocalization,
  actions: MenuActions,
  undo: UndoMenuItem,
  find: Pick<MenuItemConstructorOptions, 'enabled' | 'click'>
): MenuItemConstructorOptions[] {
  const findItem: MenuItemConstructorOptions = {
    label: t('Find…'),
    accelerator: 'CmdOrCtrl+F',
    ...(!isMac && { registerAccelerator: false }),
    ...find,
  };
  return [
    undoItem(isMac, t, actions, undo),
    { role: 'redo' },
    { type: 'separator' },
    { role: 'cut' },
    { role: 'copy' },
    { role: 'paste' },
    ...(isMac
      ? ([
          { role: 'pasteAndMatchStyle' },
          { role: 'delete' },
          { role: 'selectAll' },
          { type: 'separator' },
          findItem,
          { label: t('Speech'), submenu: [{ role: 'startSpeaking' }, { role: 'stopSpeaking' }] },
        ] satisfies MenuItemConstructorOptions[])
      : ([
          { role: 'delete' },
          { type: 'separator' },
          { role: 'selectAll' },
          { type: 'separator' },
          findItem,
        ] satisfies MenuItemConstructorOptions[])),
  ];
}

/**
 * Pure menu policy. Native Quit remains a role and reaches before-quit interception.
 * On macOS, About lives in the application menu as the native About panel.
 */
export function createMenuTemplate(
  options: { isMac: boolean; isPackaged: boolean },
  actions: MenuActions,
  messages: DesktopLocalization = createDesktopLocalization(),
  state: MenuState | null = null,
  undo: UndoMenuItem = null
): MenuItemConstructorOptions[] {
  const { isMac } = options;
  const { t } = messages;
  const ready = state !== null;
  const run = (command: MenuCommand) => () => actions.command(command);
  const radio = (label: string, checked: boolean, command: MenuCommand) => ({
    label: t(label),
    type: 'radio' as const,
    checked,
    enabled: ready,
    click: run(command),
  });
  return [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    {
      role: 'fileMenu',
      submenu: [
        {
          label: t('Finish Review'),
          accelerator: 'CmdOrCtrl+S',
          enabled: state?.canFinish ?? false,
          click: run('finish-review'),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      role: 'editMenu',
      submenu: editMenu(isMac, messages, actions, undo, { enabled: ready, click: run('find') }),
    },
    {
      label: t('View'),
      submenu: [
        {
          label: t(state?.sidebarVisible === false ? 'Show Sidebar' : 'Hide Sidebar'),
          ...(isMac && { accelerator: 'Ctrl+Command+S' }),
          enabled: ready,
          click: run('toggle-sidebar'),
        },
        { type: 'separator' },
        radio('Split view', state?.diffView !== 'unified', 'view-split'),
        radio('Unified view', state?.diffView === 'unified', 'view-unified'),
        {
          label: t('Wrap Lines'),
          type: 'checkbox',
          checked: state?.wordWrap ?? false,
          enabled: ready,
          click: run('toggle-word-wrap'),
        },
        { type: 'separator' },
        {
          label: t('Appearance'),
          submenu: [
            radio('Light theme', state?.theme === 'light', 'theme-light'),
            radio('Dark theme', state?.theme === 'dark', 'theme-dark'),
            radio(
              'System theme',
              state?.theme !== 'light' && state?.theme !== 'dark',
              'theme-system'
            ),
          ],
        },
        { type: 'separator' },
        ...(!options.isPackaged
          ? [
              { role: 'reload' as const },
              { role: 'forceReload' as const },
              { role: 'toggleDevTools' as const },
              { type: 'separator' as const },
            ]
          : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: t('Documentation'),
          click: () => {
            void actions.documentation();
          },
        },
        ...(isMac
          ? []
          : [
              { type: 'separator' as const },
              {
                label: t('About'),
                click: () => {
                  void actions.about();
                },
              },
            ]),
      ],
    },
  ];
}
