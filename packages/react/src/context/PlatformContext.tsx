import React, { createContext, useContext, type ReactNode } from 'react';

/**
 * The host the review UI runs in. Desktop hosts pass the operating system;
 * a browser host passes `web`. ConfigProvider renders it as `data-platform`
 * on the `.self-review` root, where the `mac:`, `linux:`, `web:` and
 * `desktop:` Tailwind variants select on it.
 */
export type ReviewPlatform = 'darwin' | 'linux' | 'web';

const PlatformContext = createContext<ReviewPlatform>('web');

export interface PlatformProviderProps {
  platform: ReviewPlatform;
  children: ReactNode;
}

export function PlatformProvider({ platform, children }: PlatformProviderProps) {
  return <PlatformContext.Provider value={platform}>{children}</PlatformContext.Provider>;
}

/** The host platform. Embeddings without a provider are `web`. */
export function usePlatform(): ReviewPlatform {
  return useContext(PlatformContext);
}

type NavigatorHint = Pick<Navigator, 'platform' | 'userAgent'>;

function browserRunsOnApple(navigatorHint: NavigatorHint | undefined): boolean {
  if (!navigatorHint) return false;
  return /Mac|iPhone|iPad/.test(navigatorHint.platform || navigatorHint.userAgent || '');
}

/**
 * The label of the primary shortcut modifier: `⌘` on macOS, `Ctrl` elsewhere.
 * A browser host does not know the operating system, so only `web` asks the
 * browser; desktop hosts answer from their platform.
 */
export function modKeyLabel(
  platform: ReviewPlatform,
  navigatorHint: NavigatorHint | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator
): string {
  const apple = platform === 'web' ? browserRunsOnApple(navigatorHint) : platform === 'darwin';
  return apple ? '⌘' : 'Ctrl';
}
