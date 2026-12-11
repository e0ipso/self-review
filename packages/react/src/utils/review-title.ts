import type { DiffSource, RemoteSessionInfo } from '@self-review/types';
import type { MessageKey, MessageValues } from '../localization/LocalizationContext';

type Translate = (key: MessageKey, values?: MessageValues) => string;

export interface ReviewTitle {
  /** What is under review: repository, directory, file or pull request. */
  title: string;
  /** How it was loaded: the git command, or the full path. */
  subtitle: string;
  /** Local path a desktop window can represent (macOS proxy icon), or null. */
  representedPath: string | null;
}

export const APP_NAME = 'self-review';

/** Last path segment, for POSIX and Windows-style paths. */
export function pathBasename(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, '');
  return trimmed.split(/[\\/]/).pop() || trimmed || path;
}

/** `owner/repo #42` for a forge pull or merge request URL; the URL itself otherwise. */
function remoteLabel(url: string): string {
  try {
    const { pathname } = new URL(url);
    const match = /^\/(.+?)\/(?:-\/)?(?:pull|merge_requests)\/(\d+)/.exec(pathname);
    return match ? `${match[1]} #${match[2]}` : url;
  } catch {
    return url;
  }
}

/** Window title and subtitle for a review source. Remote clones are temporary, so never represented. */
export function reviewTitle(
  source: DiffSource,
  remote: RemoteSessionInfo | null,
  t: Translate
): ReviewTitle {
  switch (source.type) {
    case 'git': {
      const command = `git diff${source.gitDiffArgs ? ` ${source.gitDiffArgs}` : ''}`;
      if (remote)
        return { title: remoteLabel(remote.remoteUrl), subtitle: command, representedPath: null };
      return {
        title: source.repository ? pathBasename(source.repository) : APP_NAME,
        subtitle: command,
        representedPath: source.repository || null,
      };
    }
    case 'directory':
      return {
        title: pathBasename(source.sourcePath),
        subtitle: t('Directory: {path}', { path: source.sourcePath }),
        representedPath: source.sourcePath,
      };
    case 'file':
      return {
        title: pathBasename(source.sourcePath),
        subtitle: t('File: {path}', { path: source.sourcePath }),
        representedPath: source.sourcePath,
      };
    case 'loading':
      return { title: APP_NAME, subtitle: t('Loading review'), representedPath: null };
    case 'welcome':
      return { title: APP_NAME, subtitle: '', representedPath: null };
  }
}

/** The document title a host shows for the review window or browser tab. */
export function documentTitle({ title }: ReviewTitle): string {
  return title === APP_NAME ? APP_NAME : `${title} — ${APP_NAME}`;
}
