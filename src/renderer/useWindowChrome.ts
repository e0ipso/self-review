import { useEffect, useRef } from 'react';
import type { DesktopBridge, MenuCommand, WindowChromeState } from '../shared/types';
import {
  useConfiguration,
  useOutputPath,
  useResolvedTheme,
} from '../../packages/react/src/context/ConfigContext';
import { useReviewSource } from '../../packages/react/src/context/ReviewContext';
import {
  useFileTreeCollapsed,
  useFileTreeExpansion,
} from '../../packages/react/src/context/FileTreeExpansionContext';
import { useReviewTitle } from '../../packages/react/src/hooks/useReviewTitle';
import { documentTitle } from '../../packages/react/src/utils/review-title';

type ChromeAPI = Pick<DesktopBridge, 'setWindowChrome' | 'onMenuCommand'>;

/**
 * Keeps the native window in step with the review: title, theme, title bar colors, menu
 * check marks and the macOS proxy icon. Native menu commands come back through here; Find
 * does nothing without `onFind`, as on the welcome screen.
 */
export function useWindowChrome(
  api: ChromeAPI,
  onFinishReview: () => void,
  onFind?: () => void
): void {
  const { config, updateConfig } = useConfiguration();
  const dark = useResolvedTheme() === 'dark';
  const expansion = useFileTreeExpansion();
  const sidebarVisible = !useFileTreeCollapsed();
  const source = useReviewSource();
  const { outputPathInfo } = useOutputPath();
  const reviewTitle = useReviewTitle();
  const reviewing = source.type !== 'loading' && source.type !== 'welcome';
  const canFinish = reviewing && outputPathInfo.outputPathWritable;
  const { theme, diffView, wordWrap } = config;
  const { representedPath } = reviewTitle;

  // Electron copies the document title to the window and its Window menu entry.
  const title = documentTitle(reviewTitle);
  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => {
    const state: WindowChromeState = {
      theme,
      dark,
      diffView,
      wordWrap,
      sidebarVisible,
      canFinish,
      representedPath,
    };
    api.setWindowChrome(state);
  }, [api, theme, dark, diffView, wordWrap, sidebarVisible, canFinish, representedPath]);

  const commands = useRef<(command: MenuCommand) => void>(() => {});
  commands.current = command => {
    switch (command) {
      case 'finish-review':
        if (canFinish) onFinishReview();
        return;
      case 'find':
        onFind?.();
        return;
      case 'toggle-sidebar':
        expansion?.toggle();
        return;
      case 'view-split':
      case 'view-unified':
        updateConfig({ diffView: command === 'view-split' ? 'split' : 'unified' });
        return;
      case 'toggle-word-wrap':
        updateConfig({ wordWrap: !wordWrap });
        return;
      case 'theme-light':
      case 'theme-dark':
      case 'theme-system':
        updateConfig({ theme: command.slice('theme-'.length) as WindowChromeState['theme'] });
        return;
    }
  };
  useEffect(() => api.onMenuCommand(command => commands.current(command)), [api]);
}
