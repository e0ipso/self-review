import type { MenuItemConstructorOptions } from 'electron';
import { createDesktopLocalization, type DesktopLocalization } from '../shared/localization';
import type { MenuCommand, WindowChromeState } from '../shared/window-chrome';

export interface MenuActions {
  documentation: () => void | Promise<void>;
  about: () => void | Promise<void>;
  /** Forwards a review command to the focused review window. */
  command: (command: MenuCommand) => void;
}

/** Review state the menu mirrors. Null until the review window reports it. */
export type MenuState = Pick<
  WindowChromeState,
  'theme' | 'diffView' | 'wordWrap' | 'sidebarVisible' | 'canFinish'
>;

/**
 * Pure menu policy. Native Quit remains a role and reaches before-quit interception.
 * On macOS, About lives in the application menu as the native About panel.
 */
export function createMenuTemplate(
  options: { isMac: boolean; isPackaged: boolean },
  actions: MenuActions,
  messages: DesktopLocalization = createDesktopLocalization(),
  state: MenuState | null = null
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
    { role: 'editMenu' },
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
