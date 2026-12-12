import type { DesktopHostInfo } from '../shared/types';

/** Desktop chrome has two variants: macOS, and everything else styled like Linux. */
export function createDesktopHostInfo(nodePlatform: string): DesktopHostInfo {
  return { platform: nodePlatform === 'darwin' ? 'darwin' : 'linux' };
}
