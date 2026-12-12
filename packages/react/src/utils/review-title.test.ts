import { describe, expect, it } from 'vitest';
import type { RemoteSessionInfo } from '@self-review/types';
import { createLocalization } from '../localization/LocalizationContext';
import { documentTitle, pathBasename, reviewTitle } from './review-title';

const { t } = createLocalization();
const remote: RemoteSessionInfo = {
  remoteUrl: 'https://github.com/acme/widgets/pull/42',
  remoteBaseSha: 'a'.repeat(40),
  remoteHeadSha: 'b'.repeat(40),
  remoteForge: 'github',
  threadSyncAvailable: true,
} as RemoteSessionInfo;

describe('reviewTitle', () => {
  it('names a local git review by repository and represents its root', () => {
    expect(
      reviewTitle({ type: 'git', gitDiffArgs: '--staged', repository: '/work/app/' }, null, t)
    ).toEqual({ title: 'app', subtitle: 'git diff --staged', representedPath: '/work/app/' });
  });

  it('names a pull request without representing its temporary clone', () => {
    const title = reviewTitle(
      { type: 'git', gitDiffArgs: 'abc...def', repository: '/tmp/clone' },
      remote,
      t
    );
    expect(title).toEqual({
      title: 'acme/widgets #42',
      subtitle: 'git diff abc...def',
      representedPath: null,
    });
  });

  it('names GitLab merge requests and falls back to the URL', () => {
    const gitlab = { ...remote, remoteUrl: 'https://gitlab.com/group/sub/proj/-/merge_requests/7' };
    expect(reviewTitle({ type: 'git', gitDiffArgs: '', repository: '' }, gitlab, t).title).toBe(
      'group/sub/proj #7'
    );
    const other = { ...remote, remoteUrl: 'not a url' };
    expect(reviewTitle({ type: 'git', gitDiffArgs: '', repository: '' }, other, t).title).toBe(
      'not a url'
    );
  });

  it('shows directory and file paths in full', () => {
    expect(reviewTitle({ type: 'directory', sourcePath: '/gen/out' }, null, t)).toEqual({
      title: 'out',
      subtitle: 'Directory: /gen/out',
      representedPath: '/gen/out',
    });
    expect(reviewTitle({ type: 'file', sourcePath: '/gen/a.md' }, null, t).subtitle).toBe(
      'File: /gen/a.md'
    );
  });

  it('uses the application name before a review loads', () => {
    expect(reviewTitle({ type: 'loading' }, null, t)).toEqual({
      title: 'self-review',
      subtitle: 'Loading review',
      representedPath: null,
    });
    expect(documentTitle(reviewTitle({ type: 'welcome' }, null, t))).toBe('self-review');
  });
});

it('formats the document title and path basenames', () => {
  expect(documentTitle({ title: 'app', subtitle: '', representedPath: null })).toBe(
    'app — self-review'
  );
  expect(pathBasename('C:\\work\\repo\\')).toBe('repo');
  expect(pathBasename('/')).toBe('/');
});
