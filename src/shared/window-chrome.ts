// Window chrome contract between the desktop renderer and main. Browser-safe: no Electron imports.

/** Commands the native menu sends to the review window. */
export const MENU_COMMANDS = [
  'finish-review',
  'toggle-sidebar',
  'view-split',
  'view-unified',
  'toggle-word-wrap',
  'theme-light',
  'theme-dark',
  'theme-system',
] as const;
export type MenuCommand = (typeof MENU_COMMANDS)[number];

/** What the native chrome mirrors from the review window: theme colors, menu state, proxy icon. */
export interface WindowChromeState {
  /** The configured appearance; main applies it to `nativeTheme.themeSource`. */
  theme: 'light' | 'dark' | 'system';
  /** The palette the window shows now, after resolving `system`. */
  dark: boolean;
  diffView: 'split' | 'unified';
  wordWrap: boolean;
  sidebarVisible: boolean;
  /** False while Finish Review is unavailable (loading, welcome, unwritable output). */
  canFinish: boolean;
  /** Absolute path of the reviewed file or directory for the macOS proxy icon, or null. */
  representedPath: string | null;
}

/** Window-relative point, in CSS pixels, where the application menu opens. */
export interface MenuPosition {
  x: number;
  y: number;
}
