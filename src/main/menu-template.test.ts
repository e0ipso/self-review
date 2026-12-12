import { describe, expect, it, vi } from 'vitest';
import type { MenuItemConstructorOptions } from 'electron';
import { createMenuTemplate, type MenuState, type UndoMenuItem } from './menu-template';

const click = (item: MenuItemConstructorOptions | undefined) =>
  item!.click!(undefined!, undefined!, undefined!);
const submenu = (
  template: MenuItemConstructorOptions[],
  match: (item: MenuItemConstructorOptions) => boolean
) => template.find(match)!.submenu as MenuItemConstructorOptions[];

const state: MenuState = {
  theme: 'dark',
  diffView: 'unified',
  wordWrap: false,
  sidebarVisible: true,
  canFinish: true,
};

it.each([true, false])('keeps native roles and supplied actions on mac=%s', isMac => {
  const actions = { documentation: vi.fn(), about: vi.fn(), command: vi.fn(), undo: vi.fn() };
  const template = createMenuTemplate({ isMac, isPackaged: true }, actions);
  expect(template.some(item => item.role === 'appMenu')).toBe(isMac);
  for (const role of ['fileMenu', 'editMenu', 'windowMenu'])
    expect(template.some(item => item.role === role)).toBe(true);
  const help = submenu(template, item => item.role === 'help');
  click(help.find(item => item.label === 'Documentation'));
  expect(actions.documentation).toHaveBeenCalledOnce();
  // macOS shows About from the application menu's native panel; Linux keeps it under Help.
  const about = help.find(item => item.label === 'About');
  expect(Boolean(about)).toBe(!isMac);
  if (about) {
    click(about);
    expect(actions.about).toHaveBeenCalledOnce();
  }
  // Native roles own Quit and Close, so before-quit interception still sees every exit.
  expect(template.some(item => item.role === 'quit' || item.label === 'Quit')).toBe(false);
  const file = submenu(template, item => item.role === 'fileMenu');
  expect(file.some(item => item.role === (isMac ? 'close' : 'quit'))).toBe(true);
});

it('disables review commands until the window reports its state', () => {
  const template = createMenuTemplate(
    { isMac: false, isPackaged: true },
    { documentation: vi.fn(), about: vi.fn(), command: vi.fn(), undo: vi.fn() }
  );
  const file = submenu(template, item => item.role === 'fileMenu');
  expect(file.find(item => item.label === 'Finish Review')!.enabled).toBe(false);
  const view = submenu(template, item => item.label === 'View');
  expect(view.find(item => item.label === 'Wrap Lines')!.enabled).toBe(false);
});

it('mirrors the review state and sends each command', () => {
  const command = vi.fn();
  const template = createMenuTemplate(
    { isMac: true, isPackaged: true },
    { documentation: vi.fn(), about: vi.fn(), command, undo: vi.fn() },
    undefined,
    state
  );
  const file = submenu(template, item => item.role === 'fileMenu');
  const finish = file.find(item => item.label === 'Finish Review')!;
  expect(finish).toMatchObject({ enabled: true, accelerator: 'CmdOrCtrl+S' });
  click(finish);
  const view = submenu(template, item => item.label === 'View');
  const sidebar = view.find(item => item.label === 'Hide Sidebar')!;
  expect(sidebar.accelerator).toBe('Ctrl+Command+S');
  click(sidebar);
  expect(view.find(item => item.label === 'Split view')!.checked).toBe(false);
  const unified = view.find(item => item.label === 'Unified view')!;
  expect(unified.checked).toBe(true);
  click(unified);
  const wrap = view.find(item => item.label === 'Wrap Lines')!;
  expect(wrap).toMatchObject({ type: 'checkbox', checked: false });
  click(wrap);
  const appearance = view.find(item => item.label === 'Appearance')!
    .submenu as MenuItemConstructorOptions[];
  expect(appearance.map(item => [item.label, item.checked])).toEqual([
    ['Light theme', false],
    ['Dark theme', true],
    ['System theme', false],
  ]);
  click(appearance[0]);
  expect(command.mock.calls.map(([name]) => name)).toEqual([
    'finish-review',
    'toggle-sidebar',
    'view-unified',
    'toggle-word-wrap',
    'theme-light',
  ]);
});

it('offers Show Sidebar while the sidebar is hidden', () => {
  const template = createMenuTemplate(
    { isMac: false, isPackaged: true },
    { documentation: vi.fn(), about: vi.fn(), command: vi.fn(), undo: vi.fn() },
    undefined,
    { ...state, sidebarVisible: false, canFinish: false }
  );
  const view = submenu(template, item => item.label === 'View');
  const sidebar = view.find(item => item.label === 'Show Sidebar')!;
  expect(sidebar.accelerator).toBeUndefined();
  const file = submenu(template, item => item.role === 'fileMenu');
  expect(file.find(item => item.label === 'Finish Review')!.enabled).toBe(false);
});

describe('Edit menu', () => {
  const edit = (isMac: boolean, undo: UndoMenuItem, actions = { undo: vi.fn() }) =>
    submenu(
      createMenuTemplate(
        { isMac, isPackaged: true },
        { documentation: vi.fn(), about: vi.fn(), command: vi.fn(), ...actions },
        undefined,
        state,
        undo
      ),
      item => item.role === 'editMenu'
    );

  it.each([true, false])('keeps the native text editing roles on mac=%s', isMac => {
    const roles = edit(isMac, null).map(item => item.role ?? item.type ?? item.label);
    expect(roles.slice(0, 6)).toEqual(['undo', 'redo', 'separator', 'cut', 'copy', 'paste']);
    expect(roles).toContain('selectAll');
    expect(roles.includes('pasteAndMatchStyle')).toBe(isMac);
  });

  it.each([
    ['comment', 'Undo Delete Comment'],
    ['reply', 'Undo Delete Reply'],
  ] as const)('names the deleted %s on Undo and forwards clicks', (deleted, label) => {
    const actions = { undo: vi.fn() };
    const undo = edit(false, deleted, actions)[0];
    expect(undo).toMatchObject({ label, accelerator: 'CmdOrCtrl+Z' });
    expect(undo.role).toBeUndefined();
    undo.click!(undefined!, undefined!, {
      triggeredByAccelerator: false,
    } as Electron.KeyboardEvent);
    undo.click!(undefined!, undefined!, { triggeredByAccelerator: true } as Electron.KeyboardEvent);
    expect(actions.undo.mock.calls).toEqual([['restore'], ['shortcut']]);
  });

  it('leaves Ctrl+Z unregistered on Linux so text fields keep their undo', () => {
    expect(edit(false, 'comment')[0].registerAccelerator).toBe(false);
    expect(edit(true, 'comment')[0].registerAccelerator).toBeUndefined();
  });

  it.each([true, false])('offers Find with the Find shortcut on mac=%s', isMac => {
    const command = vi.fn();
    const items = submenu(
      createMenuTemplate(
        { isMac, isPackaged: true },
        { documentation: vi.fn(), about: vi.fn(), command, undo: vi.fn() },
        undefined,
        state
      ),
      item => item.role === 'editMenu'
    );
    const find = items.find(item => item.label === 'Find…')!;
    expect(find).toMatchObject({ accelerator: 'CmdOrCtrl+F', enabled: true });
    // Linux: the review window owns Ctrl+F, so a key press opens Find once.
    expect(find.registerAccelerator).toBe(isMac ? undefined : false);
    click(find);
    expect(command).toHaveBeenCalledWith('find');
  });

  it('disables Find until the window reports its state', () => {
    const items = submenu(
      createMenuTemplate(
        { isMac: true, isPackaged: true },
        { documentation: vi.fn(), about: vi.fn(), command: vi.fn(), undo: vi.fn() }
      ),
      item => item.role === 'editMenu'
    );
    expect(items.find(item => item.label === 'Find…')!.enabled).toBe(false);
  });
});
