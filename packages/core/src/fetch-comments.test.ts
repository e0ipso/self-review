import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import type { ForgeThread, ForgeUrl, ForgeProvider } from './forge-provider';
import { CommandCancelledError, ForgeCliUnavailableError } from './forge-provider';
import type { MaterializeResult } from './materializer';
import { REVIEW_LEVEL_FILE_PATH } from './thread-mapper';
import { mapThreadsToReviewComments } from './thread-mapper';
import { serializeReview } from './xml-serializer';
import { parseReviewXmlString } from './xml-parser';
import type { AppConfig, DiffFile } from './types';
import { loadConfigWithProvenance, type LoadedConfig } from './config';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { buildRemoteReviewState, runFetchComments, type FetchCommentsDeps } from './fetch-comments';
import type { ReviewState } from './types';

// Mock xmllint-wasm so the round-trip test does not load WASM. The
// serializer's validation call is still asserted through the mock.
vi.mock('xmllint-wasm', () => ({
  validateXML: vi.fn(() => Promise.resolve({ valid: true, errors: [] })),
}));

function makeDiffFile(path: string, changeType: DiffFile['changeType'] = 'modified'): DiffFile {
  return {
    oldPath: changeType === 'added' ? '/dev/null' : path,
    newPath: changeType === 'deleted' ? '/dev/null' : path,
    changeType,
    isBinary: false,
    hunks: [],
  };
}

function makeThread(
  remoteId: string,
  filePath: string | null,
  line: number | null = 1
): ForgeThread {
  return {
    root: { remoteId, author: 'octocat', body: `body ${remoteId}` },
    replies: [],
    anchor:
      filePath === null
        ? null
        : {
            filePath,
            side: 'new',
            startLine: line,
            endLine: line,
            outdated: false,
          },
  };
}

const PR_URL = 'https://github.com/owner/repo/pull/42';

describe('buildRemoteReviewState', () => {
  const baseArgs = {
    remoteUrl: PR_URL,
    forge: 'github' as const,
    baseSha: 'aaa111',
    headSha: 'bbb222',
    timestamp: '2026-08-04T10:00:00.000Z',
  };

  it('places comments on their diff files in diff order, all unviewed', () => {
    const diffFiles = [makeDiffFile('src/a.ts'), makeDiffFile('src/b.ts', 'added')];
    const comments = mapThreadsToReviewComments([
      makeThread('t2', 'src/b.ts'),
      makeThread('t1', 'src/a.ts'),
    ]);

    const state = buildRemoteReviewState({ ...baseArgs, diffFiles, comments });

    expect(state.files.map(f => f.path)).toEqual(['src/a.ts', 'src/b.ts']);
    expect(state.files[0].changeType).toBe('modified');
    expect(state.files[1].changeType).toBe('added');
    expect(state.files.every(f => f.viewed === false)).toBe(true);
    expect(state.files[0].comments.map(c => c.remoteId)).toEqual(['t1']);
    expect(state.files[1].comments.map(c => c.remoteId)).toEqual(['t2']);
  });

  it('carries remote provenance and a source shape with no local attributes', () => {
    const state = buildRemoteReviewState({
      ...baseArgs,
      diffFiles: [],
      comments: [],
    });

    expect(state.remoteUrl).toBe(PR_URL);
    expect(state.remoteBaseSha).toBe('aaa111');
    expect(state.remoteHeadSha).toBe('bbb222');
    expect(state.remoteForge).toBe('github');
    expect(state.timestamp).toBe('2026-08-04T10:00:00.000Z');
    // The remote-* attributes ARE the source shape; the three source shapes
    // are mutually exclusive, so no git/directory source attributes.
    expect(state.source).toEqual({ type: 'welcome' });
  });

  it('adds synthetic entries for comment paths missing from the diff', () => {
    const diffFiles = [makeDiffFile('src/a.ts')];
    const comments = mapThreadsToReviewComments([makeThread('t1', 'src/gone.ts')]);

    const state = buildRemoteReviewState({ ...baseArgs, diffFiles, comments });

    const synthetic = state.files.find(f => f.path === 'src/gone.ts');
    expect(synthetic).toBeDefined();
    expect(synthetic!.changeType).toBe('modified');
    expect(synthetic!.viewed).toBe(false);
    expect(synthetic!.comments.map(c => c.remoteId)).toEqual(['t1']);
  });

  it('routes anchor-less threads to the review-level list, not a sentinel file', () => {
    const diffFiles = [makeDiffFile('src/a.ts')];
    const comments = mapThreadsToReviewComments([
      makeThread('rt-1', null),
      makeThread('t1', 'src/a.ts'),
      makeThread('rt-2', null),
    ]);

    const state = buildRemoteReviewState({ ...baseArgs, diffFiles, comments });

    expect(state.reviewLevelComments?.map(c => c.remoteId)).toEqual(['rt-1', 'rt-2']);
    expect(state.reviewLevelComments?.every(c => c.filePath === REVIEW_LEVEL_FILE_PATH)).toBe(true);
    expect(state.files.map(f => f.path)).toEqual(['src/a.ts']);
  });

  it('emits no review-level list when there are no review-level threads', () => {
    const state = buildRemoteReviewState({
      ...baseArgs,
      diffFiles: [makeDiffFile('src/a.ts')],
      comments: mapThreadsToReviewComments([makeThread('t1', 'src/a.ts')]),
    });

    expect(state.reviewLevelComments).toBeUndefined();
    expect(state.files.some(f => f.path === REVIEW_LEVEL_FILE_PATH)).toBe(false);
  });
});

describe('runFetchComments', () => {
  let written: Array<{ path: string; content: string; state?: ReviewState }>;
  // A bare vi.fn() infers Mock<Procedure | Constructable>, which the field
  // does not accept, so this is pinned to the field's own signature.
  let cleanup: Mock<MaterializeResult['cleanup']>;
  let provider: ForgeProvider;
  let deps: FetchCommentsDeps;

  const materializeResult = (): MaterializeResult => ({
    repoPath: '/tmp/clone',
    baseSha: 'aaa111',
    headSha: 'bbb222',
    mode: 'temp-clone',
    ownedRefs: [],
    cleanup,
  });

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    written = [];
    cleanup = vi.fn<MaterializeResult['cleanup']>();
    provider = {
      forge: 'github',
      fetchBaseBranch: vi.fn().mockResolvedValue('main'),
      fetchThreads: vi
        .fn()
        .mockResolvedValue([makeThread('t1', 'src/a.ts'), makeThread('rt-1', null)]),
    };
    deps = {
      runner: vi.fn(),
      createProvider: vi.fn().mockImplementation(() => provider),
      detectExistingClone: vi.fn().mockResolvedValue(null),
      materialize: vi.fn().mockResolvedValue(materializeResult()),
      resolveRemoteDefaultBranch: vi.fn().mockResolvedValue('trunk'),
      loadDiff: vi
        .fn()
        .mockResolvedValue({ files: [makeDiffFile('src/a.ts')], repository: '/tmp/clone' }),
      publish: vi.fn().mockImplementation(async (state: ReviewState, outputPath: string) => {
        written.push({ path: outputPath, content: '<xml/>\n', state });
        return { outputPath, assetPaths: [] };
      }),
      loadConfig: vi.fn().mockReturnValue({
        config: { outputFile: './review.xml' } as AppConfig,
        provenance: { outputFile: 'default' } as LoadedConfig['provenance'],
        sources: [],
      }),
      now: () => new Date('2026-08-04T10:00:00.000Z'),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps concurrent operation diagnostics with their own reporter through cleanup', async () => {
    const reporters = [vi.fn(), vi.fn()];
    await Promise.all(
      reporters.map((reportDiagnostic, index) => {
        const marker = `operation-${index}`;
        return runFetchComments(PR_URL, {
          cwd: `/work/${marker}`,
          reportDiagnostic,
          deps: {
            ...deps,
            loadConfig(options) {
              options?.reportDiagnostic?.(`config ${marker}`);
              return deps.loadConfig(options);
            },
            async materialize(...args) {
              const options = args[5];
              options?.reportDiagnostic?.(`materialize ${marker}`);
              return {
                ...materializeResult(),
                cleanup: async () => {
                  options?.reportDiagnostic?.(`cleanup ${marker}`);
                },
              };
            },
            async loadDiff(_args, _cwd, options) {
              options?.reportDiagnostic?.(`load ${marker}`);
              return { files: [], repository: '/tmp/clone', diagnostics: [`diff ${marker}`] };
            },
          },
        });
      })
    );
    for (const [index, reportDiagnostic] of reporters.entries()) {
      const messages = reportDiagnostic.mock.calls.map(([message]) => message).join('\n');
      expect(messages).toContain('[remote] Base branch: main');
      expect(messages).toContain('[fetch-comments] Fetched 2 threads');
      for (const stage of ['config', 'materialize', 'cleanup', 'load', 'diff']) {
        expect(messages).toContain(`${stage} operation-${index}`);
      }
      expect(messages).toContain('threads written to');
      expect(messages).not.toContain(`operation-${1 - index}`);
    }
    expect(console.error).not.toHaveBeenCalled();
  });

  it('keeps validation infrastructure diagnostics with its reporter during real publication', async () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-fetch-report-'));
    const { validateXML } = await import('xmllint-wasm');
    const { publishReview } = await import('./review-publisher');
    const reportDiagnostic = vi.fn();
    vi.mocked(validateXML).mockRejectedValueOnce(new Error('validator unavailable'));
    try {
      await runFetchComments(PR_URL, {
        cwd,
        reportDiagnostic,
        deps: { ...deps, publish: publishReview },
      });
      expect(reportDiagnostic).toHaveBeenCalledWith(
        expect.stringContaining('validator unavailable')
      );
      expect(fs.existsSync(path.join(cwd, 'review.xml'))).toBe(true);
      expect(console.error).not.toHaveBeenCalled();
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('retains validation failures and cleanup while routing schema diagnostics', async () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-fetch-invalid-'));
    const { validateXML } = await import('xmllint-wasm');
    const { publishReview } = await import('./review-publisher');
    const reportDiagnostic = vi.fn();
    vi.mocked(validateXML).mockResolvedValueOnce({
      valid: false,
      errors: [{ message: 'schema rejected', rawMessage: 'schema rejected', loc: null }],
      rawOutput: 'schema rejected',
      normalized: '',
    });
    try {
      await expect(
        runFetchComments(PR_URL, {
          cwd,
          reportDiagnostic,
          deps: { ...deps, publish: publishReview },
        })
      ).rejects.toMatchObject({ code: 'validation-failed' });
      expect(reportDiagnostic).toHaveBeenCalledWith('  schema rejected');
      expect(fs.existsSync(path.join(cwd, 'review.xml'))).toBe(false);
      expect(cleanup).toHaveBeenCalledOnce();
      expect(console.error).not.toHaveBeenCalled();
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('keeps publication successful when the completion reporter throws', async () => {
    const reportDiagnostic = vi.fn((message: string) => {
      if (message.includes('threads written to')) throw new Error('presentation failed');
    });
    await expect(
      runFetchComments(PR_URL, { cwd: '/work', reportDiagnostic, deps })
    ).resolves.toBeUndefined();
    expect(written).toHaveLength(1);
    expect(reportDiagnostic).toHaveBeenCalledWith(expect.stringContaining('threads written to'));
    expect(cleanup).toHaveBeenCalledOnce();
    expect(console.error).not.toHaveBeenCalled();
  });

  it('publishes the review to the configured output path under the inherited policy', async () => {
    await runFetchComments(PR_URL, { cwd: '/work', deps });

    expect(written).toHaveLength(1);
    expect(written[0].path).toBe('/work/review.xml');
    expect(cleanup).toHaveBeenCalled();

    // Config-supplied output path: the publisher must keep it inside the launch directory.
    const [, , options] = (deps.publish as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(options).toEqual({ outputOrigin: 'inherited', baseDir: '/work' });

    const serialized = written[0].state!;
    expect(serialized.remoteUrl).toBe(PR_URL);
    expect(serialized.remoteForge).toBe('github');
    expect(serialized.remoteBaseSha).toBe('aaa111');
    expect(serialized.remoteHeadSha).toBe('bbb222');
  });

  it('materializes against the provider base branch', async () => {
    await runFetchComments(PR_URL, { cwd: '/work', deps });

    const materializeMock = deps.materialize as ReturnType<typeof vi.fn>;
    expect(materializeMock.mock.calls[0][1]).toBe('main');
    expect(materializeMock.mock.calls[0][2]).toBe('/work');
    expect(materializeMock.mock.calls[0][4]).toBeUndefined();
  });

  it('falls back to the git-only default branch with a stderr notice when the CLI is unavailable', async () => {
    provider.fetchBaseBranch = vi
      .fn()
      .mockRejectedValue(new ForgeCliUnavailableError('github', 'gh', 'gh not found'));

    await runFetchComments(PR_URL, { cwd: '/work', deps });

    expect(deps.detectExistingClone).toHaveBeenCalledWith(expect.anything(), '/work', deps.runner, {
      signal: undefined,
    });
    expect(deps.resolveRemoteDefaultBranch).toHaveBeenCalledWith(
      expect.anything(),
      deps.runner,
      null,
      { signal: undefined }
    );
    const materializeMock = deps.materialize as ReturnType<typeof vi.fn>;
    expect(materializeMock.mock.calls[0][1]).toBe('trunk');
    expect(materializeMock.mock.calls[0][4]).toBeNull();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('falling back'));
  });

  it('fails with a clear error when thread fetching is unavailable, and still cleans up', async () => {
    provider.fetchThreads = vi
      .fn()
      .mockRejectedValue(new ForgeCliUnavailableError('github', 'gh', 'gh not found'));

    await expect(runFetchComments(PR_URL, { cwd: '/work', deps })).rejects.toThrow(/gh/);
    expect(cleanup).toHaveBeenCalled();
    expect(written).toHaveLength(0);
  });

  it('cleans up the clone when publication fails', async () => {
    deps.publish = vi.fn().mockRejectedValue(new Error('validation failed'));

    await expect(runFetchComments(PR_URL, { cwd: '/work', deps })).rejects.toThrow(
      'validation failed'
    );
    expect(cleanup).toHaveBeenCalled();
  });

  it('runs materialization under the caller signal and waits for the clone to be released', async () => {
    const controller = new AbortController();
    let released = false;
    cleanup.mockImplementation(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      released = true;
    });

    await runFetchComments(PR_URL, { cwd: '/work', deps, signal: controller.signal });

    const materializeMock = deps.materialize as ReturnType<typeof vi.fn>;
    expect(materializeMock.mock.calls[0][5]).toEqual({ signal: controller.signal });
    expect(released).toBe(true);
  });

  it('writes nothing and releases the clone when the run is cancelled during the diff load', async () => {
    const controller = new AbortController();
    deps.loadDiff = vi.fn().mockImplementation(async () => {
      controller.abort();
      return { files: [makeDiffFile('src/a.ts')], repository: '/tmp/clone' };
    });

    await expect(
      runFetchComments(PR_URL, { cwd: '/work', deps, signal: controller.signal })
    ).rejects.toBeInstanceOf(CommandCancelledError);

    expect(written).toHaveLength(0);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('loads config from the programmatic review cwd rather than the host process cwd', async () => {
    await runFetchComments(PR_URL, { cwd: '/another/project', deps });
    expect(deps.loadConfig).toHaveBeenCalledWith({ cwd: '/another/project' });
    expect(written[0].path).toBe('/another/project/review.xml');
  });

  it('uses the selected project config with inherited output trust', async () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-fetch-config-'));
    fs.writeFileSync(path.join(project, '.self-review.yaml'), 'output-file: ./project.xml\n');
    deps.loadConfig = options => loadConfigWithProvenance({ ...options, homeDir: project });
    try {
      await runFetchComments(PR_URL, { cwd: project, deps });
      expect(written[0].path).toBe(path.join(project, 'project.xml'));
      expect(deps.publish).toHaveBeenCalledWith(
        expect.anything(),
        path.join(project, 'project.xml'),
        {
          outputOrigin: 'inherited',
          baseDir: project,
        }
      );
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });

  it('passes publication cancellation through and cleans up before rejecting', async () => {
    const controller = new AbortController();
    deps.publish = vi.fn(async (_state, _target, options) => {
      await new Promise<void>(resolve =>
        (options.signal ?? controller.signal).addEventListener('abort', () => resolve(), {
          once: true,
        })
      );
      expect(options.signal).toBe(controller.signal);
      throw new Error('publication cancelled before rename');
    });
    const run = runFetchComments(PR_URL, { cwd: '/work', deps, signal: controller.signal });
    const observed = run.catch(error => error);
    await vi.waitFor(() => expect(deps.publish).toHaveBeenCalled());
    controller.abort();
    expect(await observed).toMatchObject({ message: 'publication cancelled before rename' });
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(written).toHaveLength(0);
    expect(console.error).not.toHaveBeenCalledWith(expect.stringContaining('threads written'));
  });

  it('reports an already saved output but rejects interruption during cleanup', async () => {
    const controller = new AbortController();
    let finish!: () => void;
    cleanup.mockImplementation(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        })
    );
    const run = runFetchComments(PR_URL, { cwd: '/work', deps, signal: controller.signal });
    const observed = expect(run).rejects.toBeInstanceOf(CommandCancelledError);
    await vi.waitFor(() => expect(cleanup).toHaveBeenCalled());
    controller.abort();
    expect(written).toHaveLength(1);
    finish();
    await observed;
    expect(console.error).toHaveBeenCalledWith(
      '[fetch-comments] 2 threads written to /work/review.xml'
    );
  });

  it('rejects URLs that are not PR/MR URLs', async () => {
    await expect(
      runFetchComments('https://example.com/not-a-pr', { cwd: '/work', deps })
    ).rejects.toThrow(/not a recognized/i);
    expect(deps.materialize).not.toHaveBeenCalled();
  });

  it('forwards --all-threads as includeResolved', async () => {
    await runFetchComments(PR_URL, { cwd: '/work', deps, includeResolved: true });

    expect(provider.fetchThreads).toHaveBeenCalledWith(expect.objectContaining({ number: 42 }), {
      includeResolved: true,
      reviewedHeadSha: 'bbb222',
    });
  });

  it('defaults to unresolved threads only', async () => {
    await runFetchComments(PR_URL, { cwd: '/work', deps });

    expect(provider.fetchThreads).toHaveBeenCalledWith(expect.objectContaining({ number: 42 }), {
      includeResolved: false,
      reviewedHeadSha: 'bbb222',
    });
  });

  it('produces a state that round-trips through serialize and parse', async () => {
    provider.fetchThreads = vi.fn().mockResolvedValue([
      {
        root: { remoteId: 'thread-9', author: 'octocat', body: 'anchored' },
        replies: [{ remoteId: 'reply-10', author: 'hubot', body: 'reply' }],
        anchor: {
          filePath: 'src/a.ts',
          side: 'new' as const,
          startLine: 3,
          endLine: 5,
          outdated: false,
        },
      },
      makeThread('rt-1', null),
    ] satisfies ForgeThread[]);
    // Use the REAL serializer so the round-trip exercises the production
    // Validation is mocked at module level; only the disk write is captured.
    deps.publish = async (state, outputPath) => {
      const { xml } = await serializeReview(state, outputPath);
      written.push({ path: outputPath, content: xml + '\n' });
      return { outputPath, assetPaths: [] };
    };

    await runFetchComments(PR_URL, { cwd: '/work', deps });

    expect(written).toHaveLength(1);
    const parsed = parseReviewXmlString(written[0].content);

    expect(parsed.remoteUrl).toBe(PR_URL);
    expect(parsed.remoteBaseSha).toBe('aaa111');
    expect(parsed.remoteHeadSha).toBe('bbb222');
    expect(parsed.remoteForge).toBe('github');

    const anchored = parsed.comments.find(c => c.remoteId === 'thread-9');
    expect(anchored).toBeDefined();
    expect(anchored!.filePath).toBe('src/a.ts');
    expect(anchored!.lineRange).toEqual({ side: 'new', start: 3, end: 5 });
    expect(anchored!.author).toBe('octocat');
    expect(anchored!.replies).toHaveLength(1);
    expect(anchored!.replies![0].remoteId).toBe('reply-10');

    // The anchor-less thread is a <review>/<comment>, never a <file path="">.
    expect(written[0].content).not.toContain('<file path=""');
    expect(written[0].content.indexOf('remote-id="rt-1"')).toBeLessThan(
      written[0].content.indexOf('<file ')
    );
    expect(parsed.comments.some(c => c.remoteId === 'rt-1')).toBe(false);
    expect(parsed.reviewLevelComments.map(c => c.remoteId)).toEqual(['rt-1']);
    expect(parsed.reviewLevelComments[0].filePath).toBe(REVIEW_LEVEL_FILE_PATH);

    // No file marked viewed: nothing has been reviewed yet.
    expect(parsed.viewedFiles).toEqual([]);
  });
});

describe('fetch-comments owns supplied temporary clone storage', () => {
  it.each([
    'success',
    'clone-failure',
    'thread-cancel',
    'load-failure',
    'publish-failure',
  ] as const)('runs real materialization and disposes supplied ownership after %s', async stage => {
    const controller = new AbortController();
    const released: string[] = [];
    const owned = '/__virtual_fetch_clone__';
    const storage = {
      root: owned,
      async create() {
        return this.root;
      },
      async remove(target: string) {
        expect(target).toBe(this.root);
        released.push(target);
      },
      removeSync() {
        throw new Error('unexpected synchronous cleanup');
      },
    };
    let cloneTarget: string | undefined;
    let published = false;
    const execute = runFetchComments(PR_URL, {
      cwd: '/__virtual_launch__',
      temporaryClones: storage,
      signal: controller.signal,
      reportDiagnostic: () => {},
      deps: {
        detectExistingClone: async () => null,
        runner: async (_command, args) => {
          if (args[0] === 'clone') {
            cloneTarget = args.at(-1);
            if (stage === 'clone-failure') throw new Error('clone failed');
          }
          return {
            stdout: args.includes('rev-parse') ? 'a'.repeat(40) : '',
            stderr: '',
            exitCode: 0,
          };
        },
        createProvider: () => ({
          forge: 'github',
          fetchBaseBranch: async () => 'main',
          fetchThreads: async () => {
            if (stage === 'thread-cancel') {
              controller.abort();
              throw new CommandCancelledError('aborted', 'gh', []);
            }
            return [];
          },
        }),
        loadDiff: async (_args, cwd) => {
          expect(cwd).toBe(owned);
          if (stage === 'load-failure') throw new Error('load failed');
          return { files: [], repository: cwd };
        },
        loadConfig: () =>
          loadConfigWithProvenance({
            cwd: '/__virtual_launch__',
            homeDir: '/__missing_config__',
          }),
        publish: async (_state, outputPath) => {
          if (stage === 'publish-failure') throw new Error('publish failed');
          published = true;
          return { outputPath, assetPaths: [] };
        },
      },
    });
    if (stage === 'success') await expect(execute).resolves.toBeUndefined();
    else await expect(execute).rejects.toThrow();
    expect(cloneTarget).toBe(owned);
    expect(released).toEqual([owned]);
    expect(published).toBe(stage === 'success');
  });
});
