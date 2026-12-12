import { isAbsolute } from 'path';
import type { BrowserWindow, BrowserWindowConstructorOptions, NativeTheme } from 'electron';
import type { MenuPosition, UndoMenuState, WindowChromeState } from '../shared/window-chrome';

/** Height of the unified toolbar; `--sr-toolbar-height` in the review stylesheet. */
export const TOOLBAR_HEIGHT = 52;
/** Linux window controls stop above the toolbar's bottom hairline, so it runs the full width. */
export const OVERLAY_HEIGHT = TOOLBAR_HEIGHT - 1;
/**
 * macOS: a clear window lets the `sidebar` vibrancy show through the sidebar's `material`
 * fill. Every other surface paints its own background. The toolbar's translucency is the
 * in-window `material-toolbar`, not a second native material: it has to blur the diff that
 * scrolls beneath it, which window vibrancy cannot see, and it matches the browser host.
 */
const CLEAR_BACKGROUND = '#00000000';
/** macOS: the traffic lights sit centered in the toolbar row, over the sidebar. */
const TRAFFIC_LIGHT_POSITION = { x: 18, y: 19 };
const MAX_REPRESENTED_PATH = 4096;
const MAX_MENU_COORDINATE = 100_000;

/** Native chrome colors. They mirror `--sr-window` and `--sr-label` in the review stylesheet. */
export const CHROME_PALETTE = {
  light: { background: '#f6f6f6', symbol: '#1d1d1f' },
  dark: { background: '#2b2b2d', symbol: '#ececee' },
} as const;

export function chromePalette(dark: boolean) {
  return dark ? CHROME_PALETTE.dark : CHROME_PALETTE.light;
}

function overlay(palette: ReturnType<typeof chromePalette>) {
  return { color: palette.background, symbolColor: palette.symbol, height: OVERLAY_HEIGHT };
}

/**
 * Title bar per platform. macOS insets the traffic lights into the toolbar and puts the
 * sidebar material behind a clear window. Linux hides the title bar and draws the window
 * controls over the toolbar's trailing edge; the menu bar stays reachable with Alt and from
 * the toolbar's menu button.
 */
export function windowChromeOptions(
  platform: NodeJS.Platform,
  dark: boolean
): BrowserWindowConstructorOptions {
  const palette = chromePalette(dark);
  if (platform === 'darwin') {
    return {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: TRAFFIC_LIGHT_POSITION,
      vibrancy: 'sidebar',
      backgroundColor: CLEAR_BACKGROUND,
    };
  }
  return {
    titleBarStyle: 'hidden',
    titleBarOverlay: overlay(palette),
    autoHideMenuBar: true,
    backgroundColor: palette.background,
  };
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected an object payload.');
  return value as Record<string, unknown>;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T))
    throw new Error('Unexpected window chrome value.');
  return value as T;
}

function flag(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new Error('Expected a boolean.');
  return value;
}

/** The proxy icon is cosmetic, but its path still comes from the renderer: accept only a plain absolute path. */
function representedPath(value: unknown): string | null {
  if (value === null) return null;
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_REPRESENTED_PATH ||
    value.includes('\0') ||
    !isAbsolute(value)
  )
    throw new Error('Invalid represented path.');
  return value;
}

export function decodeWindowChromeState(value: unknown): WindowChromeState {
  const input = record(value);
  return {
    theme: oneOf(input.theme, ['light', 'dark', 'system'] as const),
    dark: flag(input.dark),
    diffView: oneOf(input.diffView, ['split', 'unified'] as const),
    wordWrap: flag(input.wordWrap),
    sidebarVisible: flag(input.sidebarVisible),
    canFinish: flag(input.canFinish),
    representedPath: representedPath(input.representedPath),
  };
}

export function decodeUndoMenuState(value: unknown): UndoMenuState {
  const input = record(value);
  if (input.deleted === null) return { deleted: null };
  return { deleted: oneOf(input.deleted, ['comment', 'reply'] as const) };
}

export function decodeMenuPosition(value: unknown): MenuPosition {
  const input = record(value);
  const coordinate = (raw: unknown) => {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) throw new Error('Invalid coordinate.');
    return Math.round(Math.min(Math.max(raw, 0), MAX_MENU_COORDINATE));
  };
  return { x: coordinate(input.x), y: coordinate(input.y) };
}

type ChromeWindow = Pick<
  BrowserWindow,
  'setBackgroundColor' | 'setTitleBarOverlay' | 'setRepresentedFilename'
>;

/** Native appearance follows the review: menus, dialogs, title bar and the pre-paint background. */
export function applyWindowChrome(
  window: ChromeWindow,
  theme: Pick<NativeTheme, 'themeSource'>,
  platform: NodeJS.Platform,
  state: WindowChromeState
): void {
  theme.themeSource = state.theme;
  if (platform === 'darwin') {
    // The window stays clear for vibrancy; the material follows `themeSource` by itself.
    window.setRepresentedFilename(state.representedPath ?? '');
    return;
  }
  const palette = chromePalette(state.dark);
  window.setBackgroundColor(palette.background);
  window.setTitleBarOverlay(overlay(palette));
}
