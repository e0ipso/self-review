// Opening a guide by path against real repositories; the PR/MR bootstrap is the only stand-in.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GuideModeError } from '../../packages/core/src/guide-mode';
import { GUIDE_WORKING_TREE_CHANGED } from '../../packages/core/src/guide-local';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import { gitSync, GIT_REPO_ENV_VARS } from '../../packages/core/src/test-support/git-env';
import { DEFAULT_CONFIG } from '../../packages/react/src/config-defaults';
import { openGuideReview } from './guide-opening';
import type { GuideOpeningOptions } from './guide-opening';

const REMOTE_URL = 'https://github.com/example/repo/pull/7';
const BASE = 'a'.repeat(40);
const HEAD = 'b'.repeat(40);

let tmp: string;
let repo: string;
let base: string;
let head: string;
// Code under test spawns git with the inherited environment; a hook's repository variables would
// redirect it to the surrounding checkout (SR-0055).
const savedGitEnv = new Map<string, string | undefined>();
beforeAll(() => {
  for (const name of GIT_REPO_ENV_VARS) {
    savedGitEnv.set(name, process.env[name]);
    delete process.env[name];
  }
});
afterAll(() => {
  for (const [name, value] of savedGitEnv) if (value !== undefined) process.env[name] = value;
});

function git(cwd: string, ...args: string[]): string {
  return gitSync(args, { cwd }).trim();
}

function guideXml(attributes: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<guide xmlns="urn:self-review-guide:v2" ${attributes}>
  <overview>Pinned walkthrough.</overview>
  <group name="Changes"><rationale>Start here.</rationale>
    <slice path="a.txt"><description>Edited.</description></slice>
    <slice path="b.txt"><description>Added.</description></slice>
  </group>
</guide>`;
}

function writeGuide(name: string, attributes: string): string {
  const path = join(tmp, name);
  writeFileSync(path, guideXml(attributes));
  return path;
}

function options(overrides: Partial<GuideOpeningOptions> = {}): GuideOpeningOptions {
  return {
    cwd: repo,
    config: DEFAULT_CONFIG,
    outputPath: join(repo, 'review.xml'),
    resumePath: null,
    signal: new AbortController().signal,
    openRemote: vi.fn(async () => {
      throw new Error('unexpected remote open');
    }),
    log: () => {},
    ...overrides,
  };
}

beforeEach(() => {
  tmp = realpathSync(mkdtempSync(join(tmpdir(), 'desktop-guide-open-')));
  repo = join(tmp, 'repo');
  mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'user.email', 'test@example.com');
  git(repo, 'config', 'user.name', 'Test');
  git(repo, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(repo, 'a.txt'), 'one\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'base');
  base = git(repo, 'rev-parse', 'HEAD');
  writeFileSync(join(repo, 'a.txt'), 'two\n');
  writeFileSync(join(repo, 'b.txt'), 'added at head\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'head');
  head = git(repo, 'rev-parse', 'HEAD');
  // Past the pinned head: a later commit and a dirty working tree.
  writeFileSync(join(repo, 'a.txt'), 'later\n');
  writeFileSync(join(repo, 'c.txt'), 'after head\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'later');
  writeFileSync(join(repo, 'a.txt'), 'dirty\n');
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe('local guides', () => {
  it('loads exactly the pinned commit pair from outside the repository', async () => {
    const guidePath = writeGuide(
      'step.guide.xml',
      `base-sha="${base}" head-sha="${head}" repository="repo" git-diff-args="main~2..main~1"`
    );
    const opened = await openGuideReview(guidePath, options({ cwd: tmp }));

    expect(opened.remote).toBeNull();
    expect(opened.payload.files.map(file => file.newPath).sort()).toEqual(['a.txt', 'b.txt']);
    expect(opened.payload.source).toEqual({
      type: 'git',
      gitDiffArgs: `${base} ${head}`,
      repository: repo,
    });
    expect(opened.identity?.newSide).toEqual({ kind: 'commit', sha: head });
    expect(opened.loadedReview).toBeTruthy();
    expect(opened.guide.overview).toBe('Pinned walkthrough.');
    expect(opened.guide.groups[0].slices.map(slice => slice.path)).toEqual(['a.txt', 'b.txt']);
    expect(opened.config).toEqual(DEFAULT_CONFIG);
  });

  it('warns through the diff payload when an uncommitted guide no longer matches', async () => {
    const guidePath = writeGuide(
      'wip.guide.xml',
      `base-sha="${git(repo, 'rev-parse', 'HEAD')}" diff-fingerprint="${'0'.repeat(64)}"`
    );
    const opened = await openGuideReview(guidePath, options());

    expect(opened.payload.files.map(file => file.newPath)).toContain('a.txt');
    expect(opened.payload.diagnostics).toContain(GUIDE_WORKING_TREE_CHANGED);
  });

  it('passes the guide, output and resume paths as fingerprint exclusions', async () => {
    const loadGuidedLocalReview = vi.fn(async () => {
      throw new Error('stop');
    });
    const guidePath = writeGuide(
      'wip.guide.xml',
      `base-sha="${base}" diff-fingerprint="${'0'.repeat(64)}"`
    );
    const signal = new AbortController().signal;
    await expect(
      openGuideReview(guidePath, options({ resumePath: join(repo, 'old.xml'), signal }), {
        loadGuidedLocalReview,
      })
    ).rejects.toThrow('stop');
    expect(loadGuidedLocalReview).toHaveBeenCalledWith(
      expect.objectContaining({
        guidePath,
        source: expect.objectContaining({ kind: 'local-uncommitted' }),
      }),
      DEFAULT_CONFIG,
      repo,
      expect.any(Function),
      {
        signal,
        timeoutMs: 30_000,
        fingerprintExclusions: [guidePath, join(repo, 'review.xml'), join(repo, 'old.xml')],
      }
    );
  });

  it.each([
    [
      'an invalid guide',
      '<guide xmlns="urn:self-review-guide:v2"><bogus/></guide>',
      'invalid-guide',
    ],
    ['a guide without provenance', guideXml(''), 'missing-provenance'],
    [
      'a guide whose commits are absent',
      guideXml(`base-sha="${'f'.repeat(40)}" head-sha="${'e'.repeat(40)}"`),
      'commits-not-found',
    ],
  ])('refuses %s with a GuideModeError', async (_name, content, code) => {
    const guidePath = join(tmp, 'bad.guide.xml');
    writeFileSync(guidePath, content);
    const failure = await openGuideReview(guidePath, options()).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(GuideModeError);
    expect(failure).toMatchObject({ code, guidePath });
  });
});

describe('PR/MR guides', () => {
  function remoteResult(cleanup = vi.fn(async () => {})): RemoteBootstrapResult {
    return {
      payload: {
        files: [
          { oldPath: 'b.txt', newPath: 'b.txt', hunks: [], changeType: 'added', isBinary: false },
        ],
        source: { type: 'git', gitDiffArgs: `${BASE}...${HEAD}`, repository: tmp },
      },
      identity: {
        mode: 'remote',
        sourceRoot: tmp,
        invocationCwd: tmp,
        gitDiffArgv: [`${BASE}...${HEAD}`],
        pathPrefix: '',
        oldSide: { kind: 'commit', sha: BASE },
        newSide: { kind: 'commit', sha: HEAD },
      },
      session: {
        forgeUrl: {
          forge: 'github',
          host: 'github.com',
          owner: 'example',
          repo: 'repo',
          number: 7,
        },
        repoPath: tmp,
        gitDiffArgs: [`${BASE}...${HEAD}`],
        mode: 'temp-clone',
        cleanup,
        remote: {
          remoteUrl: REMOTE_URL,
          remoteBaseSha: BASE,
          remoteHeadSha: HEAD,
          remoteForge: 'github',
          threadSyncAvailable: false,
          temporaryClone: true,
        },
        fetchedThreads: [],
        fetchedComments: [],
      },
    };
  }

  it('bootstraps the pinned SHAs under the caller-owned remote lifetime', async () => {
    const guidePath = writeGuide(
      'pr.guide.xml',
      `remote-url="${REMOTE_URL}" remote-forge="github" remote-base-sha="${BASE}" remote-head-sha="${HEAD}"`
    );
    const result = remoteResult();
    const bootstrapRemoteDiff = vi.fn(async () => result);
    const owner = new AbortController();
    const lifetime = new AbortController();
    const openRemote = vi.fn<GuideOpeningOptions['openRemote']>(bootstrap => bootstrap(lifetime));
    const opened = await openGuideReview(
      guidePath,
      options({
        cwd: tmp,
        signal: owner.signal,
        openRemote,
        config: { ...DEFAULT_CONFIG, ignore: ['*.lock'] },
      }),
      { bootstrapRemoteDiff }
    );

    expect(openRemote).toHaveBeenCalledOnce();
    expect(bootstrapRemoteDiff).toHaveBeenCalledWith(
      REMOTE_URL,
      tmp,
      ['*.lock'],
      {},
      {
        signal: expect.any(AbortSignal),
        pinned: { baseSha: BASE, headSha: HEAD },
      }
    );
    const { signal } = (bootstrapRemoteDiff.mock.calls[0] as unknown[])[4] as {
      signal: AbortSignal;
    };
    lifetime.abort(new Error('closed'));
    expect(signal.aborted).toBe(true);
    expect(opened.remote).toBe(result);
    expect(opened.payload).toBe(result.payload);
    expect(opened.identity).toBe(result.identity);
    expect(opened.guide.groups[0].slices.map(slice => slice.path)).toEqual(['b.txt']);
    expect(result.session.cleanup).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a forge that contradicts the URL',
      `remote-url="${REMOTE_URL}" remote-forge="gitlab"`,
      /remote-forge gitlab does not match/,
    ],
    [
      'an unrecognized URL',
      'remote-url="https://example.com/not/a/pr" remote-forge="github"',
      /not a GitHub pull request or GitLab merge request URL/,
    ],
  ])('refuses %s before opening anything', async (_name, remote, message) => {
    const guidePath = writeGuide(
      'pr.guide.xml',
      `${remote} remote-base-sha="${BASE}" remote-head-sha="${HEAD}"`
    );
    const openRemote = vi.fn();
    const failure = await openGuideReview(guidePath, options({ openRemote })).catch(
      (error: unknown) => error
    );
    expect(failure).toBeInstanceOf(GuideModeError);
    expect(failure).toMatchObject({ code: 'invalid-provenance', guidePath });
    expect((failure as Error).message).toMatch(message);
    expect(openRemote).not.toHaveBeenCalled();
  });
});
