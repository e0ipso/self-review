import { describe, expect, it, vi } from 'vitest';
import {
  applyWindowChrome,
  CHROME_PALETTE,
  chromePalette,
  decodeMenuPosition,
  decodeWindowChromeState,
  OVERLAY_HEIGHT,
  TOOLBAR_HEIGHT,
  windowChromeOptions,
} from './window-chrome';
import { readFileSync } from 'node:fs';

const state = {
  theme: 'dark' as const,
  dark: true,
  diffView: 'unified' as const,
  wordWrap: false,
  sidebarVisible: true,
  canFinish: true,
  representedPath: '/work/repo',
};

describe('windowChromeOptions', () => {
  it.each([false, true])(
    'insets the macOS traffic lights into the toolbar of an opaque window (dark: %s)',
    dark => {
      const options = windowChromeOptions('darwin', dark);
      expect(options.titleBarStyle).toBe('hiddenInset');
      expect(options.trafficLightPosition).toEqual({ x: 18, y: 19 });
      expect(options.titleBarOverlay).toBeUndefined();
      expect(options.vibrancy).toBeUndefined();
      expect(options.backgroundColor).toBe(chromePalette(dark).background);
    }
  );

  it('draws Linux window controls over a toolbar-high overlay and keeps the menu on Alt', () => {
    const options = windowChromeOptions('linux', true);
    expect(options.titleBarStyle).toBe('hidden');
    expect(options.autoHideMenuBar).toBe(true);
    expect(options.titleBarOverlay).toEqual({
      color: CHROME_PALETTE.dark.background,
      symbolColor: CHROME_PALETTE.dark.symbol,
      height: OVERLAY_HEIGHT,
    });
    expect(options.vibrancy).toBeUndefined();
    expect(options.backgroundColor).toBe(CHROME_PALETTE.dark.background);
  });

  it('stops the Linux window controls above the toolbar hairline', () => {
    expect(OVERLAY_HEIGHT).toBe(TOOLBAR_HEIGHT - 1);
  });
});

describe('native chrome and the review stylesheet', () => {
  const css = readFileSync(new URL('../../packages/react/src/styles.css', import.meta.url), 'utf8');
  // The first block is `.self-review` (light); the second is `.self-review.dark`.
  const values = (name: string) =>
    [...css.matchAll(new RegExp(`--sr-${name}:\\s*([^;]+);`, 'g'))].map(match => match[1]);

  it('uses the toolbar height of the stylesheet', () => {
    expect(values('toolbar-height')).toEqual([`${TOOLBAR_HEIGHT}px`]);
  });

  it('paints the title bar in the window and label colors of both themes', () => {
    expect(values('window').slice(0, 2)).toEqual([
      CHROME_PALETTE.light.background,
      CHROME_PALETTE.dark.background,
    ]);
    expect(values('label').slice(0, 2)).toEqual([
      CHROME_PALETTE.light.symbol,
      CHROME_PALETTE.dark.symbol,
    ]);
  });
});

describe('decodeWindowChromeState', () => {
  it('accepts a complete state', () => {
    expect(decodeWindowChromeState(state)).toEqual(state);
    expect(decodeWindowChromeState({ ...state, representedPath: null }).representedPath).toBe(null);
  });

  it.each([
    ['a non-object', 'dark'],
    ['an unknown theme', { ...state, theme: 'sepia' }],
    ['a non-boolean flag', { ...state, wordWrap: 'yes' }],
    ['an unknown view', { ...state, diffView: 'stacked' }],
    ['a relative path', { ...state, representedPath: 'repo' }],
    ['a NUL in the path', { ...state, representedPath: '/repo\0x' }],
    ['an overlong path', { ...state, representedPath: `/${'a'.repeat(5000)}` }],
  ])('rejects %s', (_name, value) => {
    expect(() => decodeWindowChromeState(value)).toThrow();
  });
});

it('clamps menu positions to finite window coordinates', () => {
  expect(decodeMenuPosition({ x: 12.6, y: -4 })).toEqual({ x: 13, y: 0 });
  expect(() => decodeMenuPosition({ x: Number.NaN, y: 0 })).toThrow();
  expect(() => decodeMenuPosition({ x: '1', y: 0 })).toThrow();
});

describe('applyWindowChrome', () => {
  const window = () => ({
    setBackgroundColor: vi.fn(),
    setTitleBarOverlay: vi.fn(),
    setRepresentedFilename: vi.fn(),
  });

  it('follows the review theme on Linux, including the window controls', () => {
    const target = window();
    const theme = { themeSource: 'system' as Electron.NativeTheme['themeSource'] };
    applyWindowChrome(target, theme, 'linux', state);
    expect(theme.themeSource).toBe('dark');
    expect(target.setBackgroundColor).toHaveBeenCalledWith(CHROME_PALETTE.dark.background);
    expect(target.setTitleBarOverlay).toHaveBeenCalledWith({
      color: CHROME_PALETTE.dark.background,
      symbolColor: CHROME_PALETTE.dark.symbol,
      height: OVERLAY_HEIGHT,
    });
    expect(target.setRepresentedFilename).not.toHaveBeenCalled();
  });

  it('paints the macOS background in the review theme and sets the proxy icon', () => {
    const target = window();
    const theme = { themeSource: 'system' as Electron.NativeTheme['themeSource'] };
    applyWindowChrome(target, theme, 'darwin', { ...state, theme: 'light', dark: false });
    expect(theme.themeSource).toBe('light');
    expect(target.setBackgroundColor).toHaveBeenCalledWith(CHROME_PALETTE.light.background);
    expect(target.setRepresentedFilename).toHaveBeenCalledWith('/work/repo');
    // macOS has no title bar overlay: the traffic lights are native.
    expect(target.setTitleBarOverlay).not.toHaveBeenCalled();
    applyWindowChrome(target, theme, 'darwin', { ...state, representedPath: null });
    expect(target.setBackgroundColor).toHaveBeenLastCalledWith(CHROME_PALETTE.dark.background);
    expect(target.setRepresentedFilename).toHaveBeenLastCalledWith('');
  });
});
