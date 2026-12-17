import { describe, expect, it, vi } from 'vitest';
import { initializeSession } from './startup';
import { createDesktopSession } from './desktop-session';
import type { StartupOperations, StartupPlan } from './startup-operations';
import type { GuideReview } from './guide-opening';
import { DEFAULT_CONFIG } from '../../packages/react/src/config-defaults';
import { GuideModeError } from '../../packages/core/src/guide-mode';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';

function fixture() {
  const desktop = createDesktopSession(process.cwd());
  const plan: StartupPlan = {
    config: DEFAULT_CONFIG,
    gitDiffArgs: [],
    source: { mode: 'welcome' },
    output: desktop.output,
    remoteUrl: null,
    resumeFrom: null,
  };
  const operations: StartupOperations = {
    prepare: vi.fn(async () => plan),
    loadLocal: vi.fn(async () => ({
      payload: { files: [], source: { type: 'welcome' as const } },
      identity: null,
    })),
    loadRemote: vi.fn(async () => {
      throw new Error('unexpected remote load');
    }),
    resume: vi.fn(async () => ({
      comments: [],
      viewedFiles: ['a.ts'],
      gitDiffArgs: '',
      source: { type: 'welcome' as const },
      importDiagnostics: [],
    })),
    openGuide: vi.fn(async () => {
      throw new Error('unexpected guide open');
    }),
    reportDiagnostic: vi.fn(),
  };
  return { desktop, plan, operations };
}
it('uses only supplied startup effects and preserves the launch directory and signal', async () => {
  const { desktop, operations, plan } = fixture();
  const confirm = vi.fn(async () => true);
  await expect(initializeSession(desktop, undefined, confirm, operations)).resolves.toBe(true);
  expect(operations.prepare).toHaveBeenCalledWith(desktop.cwd, desktop.operations.signal);
  expect(operations.loadLocal).toHaveBeenCalledWith(plan, desktop.cwd, desktop.operations.signal);
  expect(confirm).not.toHaveBeenCalled();
  expect(desktop.review.diffData?.source.type).toBe('welcome');
});
it('waits for supplied resume hydration before reporting startup ready', async () => {
  const { desktop, operations, plan } = fixture();
  plan.resumeFrom = 'previous.xml';
  let release!: () => void;
  operations.resume = vi.fn(async () => {
    await new Promise<void>(resolve => {
      release = resolve;
    });
    return {
      comments: [],
      viewedFiles: ['a.ts'],
      gitDiffArgs: '',
      source: { type: 'welcome' as const },
      importDiagnostics: [],
    };
  });
  let ready = false;
  const pending = initializeSession(desktop, undefined, async () => true, operations).then(
    result => {
      ready = result;
    }
  );
  await vi.waitFor(() => expect(operations.resume).toHaveBeenCalled());
  expect(ready).toBe(false);
  expect(operations.resume).toHaveBeenCalledWith(
    desktop.review,
    `${desktop.cwd}/previous.xml`,
    desktop.operations.signal
  );
  release();
  await pending;
  expect(ready).toBe(true);
  expect(desktop.review.resumeViewedFiles).toEqual(['a.ts']);
});
it('rejects a load completed after cancellation without committing its diff', async () => {
  const { desktop, operations } = fixture();
  const abort = new AbortController();
  operations.loadLocal = async () => {
    abort.abort(new Error('expired'));
    return { payload: { files: [], source: { type: 'welcome' as const } }, identity: null };
  };
  await expect(
    initializeSession(desktop, abort.signal, async () => true, operations)
  ).rejects.toThrow('expired');
  expect(desktop.review.diffData).toBeNull();
});

it('keeps a declined native load uncommitted and never loads resume or guide', async () => {
  const { desktop, operations, plan } = fixture();
  plan.source = { mode: 'directory', sourcePath: desktop.cwd };
  operations.loadLocal = async () => ({
    payload: { files: [], source: { type: 'directory', sourcePath: desktop.cwd } },
    identity: null,
  });
  plan.resumeFrom = 'previous.xml';
  await expect(initializeSession(desktop, undefined, async () => false, operations)).resolves.toBe(
    false
  );
  expect(desktop.review.diffData).toBeNull();
  expect(operations.resume).not.toHaveBeenCalled();
  expect(operations.openGuide).not.toHaveBeenCalled();
});
it('commits the supplied identity and loads no guide outside guide mode', async () => {
  const { desktop, operations, plan } = fixture();
  const { cwd } = desktop;
  plan.source = { mode: 'directory', sourcePath: cwd };
  const identity: import('../shared/types').ReviewSourceIdentity = {
    mode: 'directory',
    sourceRoot: cwd,
    invocationCwd: cwd,
    gitDiffArgv: [],
    pathPrefix: '',
    oldSide: { kind: 'none' },
    newSide: { kind: 'directory' },
  };
  operations.loadLocal = async () => ({
    payload: {
      files: [{ oldPath: '', newPath: 'a.ts', hunks: [], changeType: 'added', isBinary: false }],
      source: { type: 'directory', sourcePath: cwd },
    },
    identity,
  });
  const owner = new AbortController();
  await initializeSession(desktop, owner.signal, async () => true, operations);
  expect(desktop.review.sourceIdentity).toBe(identity);
  expect(desktop.review.reviewedPaths.has('a.ts')).toBe(true);
  expect(operations.openGuide).not.toHaveBeenCalled();
  expect(desktop.review.guideData).toBeNull();
});
it('keeps remote cleanup owned through confirmation, resume drift, and guide loading', async () => {
  const { desktop, operations, plan } = fixture();
  plan.source = { mode: 'remote' };
  plan.remoteUrl = 'https://github.com/example/repo/pull/1';
  plan.resumeFrom = 'previous.xml';
  const cleanup = vi.fn(async () => {});
  const remote = {
    remoteUrl: plan.remoteUrl,
    remoteBaseSha: 'base',
    remoteHeadSha: 'live',
    remoteForge: 'github' as const,
    temporaryClone: true,
    threadSyncAvailable: true,
  };
  operations.resume = async session => {
    session.resumeImportDiagnostics = ['Kept feedback visible.'];
    return {
      comments: [],
      viewedFiles: [],
      gitDiffArgs: '',
      source: { type: 'welcome' },
      importDiagnostics: [],
      remoteHeadSha: 'recorded',
    };
  };
  operations.loadRemote = vi.fn(async () => ({
    payload: {
      files: [],
      source: { type: 'git' as const, repository: desktop.cwd, gitDiffArgs: 'base...live' },
    },
    identity: {
      mode: 'remote' as const,
      sourceRoot: desktop.cwd,
      invocationCwd: desktop.cwd,
      gitDiffArgv: ['base...live'],
      pathPrefix: '',
      oldSide: { kind: 'commit' as const, sha: 'base' },
      newSide: { kind: 'commit' as const, sha: 'live' },
    },
    session: {
      remote,
      cleanup,
      fetchedComments: [],
      fetchedThreads: [],
      repoPath: desktop.cwd,
      gitDiffArgs: ['base...live'],
      mode: 'temp-clone' as const,
      forgeUrl: {
        forge: 'github' as const,
        host: 'github.com',
        owner: 'example',
        repo: 'repo',
        number: 1,
      },
    },
  }));
  await expect(initializeSession(desktop, undefined, async () => true, operations)).resolves.toBe(
    true
  );
  expect(operations.loadLocal).not.toHaveBeenCalled();
  expect(operations.loadRemote).toHaveBeenCalledWith(
    plan.remoteUrl,
    desktop.cwd,
    plan.config.ignore,
    expect.any(AbortSignal)
  );
  expect(desktop.remoteInfo).toBe(remote);
  expect(desktop.review.resumeRemoteDrift).toEqual({
    recordedHeadSha: 'recorded',
    liveHeadSha: 'live',
    drifted: true,
  });
  expect(operations.reportDiagnostic).toHaveBeenCalledWith(
    '[main] Resume import: Kept feedback visible.'
  );
  expect(cleanup).not.toHaveBeenCalled();
  await desktop.remote.dispose('done');
  expect(cleanup).toHaveBeenCalledOnce();
});

it('uses a supplied output inspector without probing a physical output path', async () => {
  const { desktop, operations, plan } = fixture();
  plan.output = { path: '/virtual/review.xml', origin: 'explicit' };
  const inspectOutput = vi.fn(() => null);
  Object.assign(operations, { inspectOutput });
  await expect(initializeSession(desktop, undefined, async () => true, operations)).resolves.toBe(
    true
  );
  expect(inspectOutput).toHaveBeenCalledWith(plan.output, desktop.review.attachmentOrigins);
  expect(desktop.review.outputPathInfo).toEqual({
    resolvedOutputPath: plan.output.path,
    outputPathWritable: true,
  });
});

it.each(['throw', 'reject'] as const)(
  'keeps supplied output inspection committed with a %s reporter',
  async mode => {
    const { desktop, operations, plan } = fixture();
    plan.output = { path: '/virtual/review.xml', origin: 'inherited', baseDir: '/virtual' };
    operations.inspectOutput = vi.fn(async () => ({
      code: 'permission-denied' as const,
      message: 'read only',
    }));
    operations.reportDiagnostic = vi.fn(() => {
      if (mode === 'throw') throw new Error('report failed');
      return Promise.reject(new Error('report failed'));
    });
    await expect(initializeSession(desktop, undefined, async () => true, operations)).resolves.toBe(
      true
    );
    expect(desktop.output).toBe(plan.output);
    expect(desktop.review.outputPathInfo).toEqual({
      resolvedOutputPath: plan.output.path,
      outputPathWritable: false,
    });
    expect(operations.reportDiagnostic).toHaveBeenCalledExactlyOnceWith(
      '[main] Output path check (permission-denied): read only'
    );
  }
);

it('does not consult the physical filesystem for old providers omitting output inspection', async () => {
  const { desktop, operations, plan } = fixture();
  plan.output = { path: '/virtual/review.xml', origin: 'explicit' };
  await expect(initializeSession(desktop, undefined, async () => true, operations)).resolves.toBe(
    true
  );
  expect(desktop.review.outputPathInfo?.outputPathWritable).toBe(true);
});

describe('guide mode', () => {
  const guide = { overview: 'Read me first.', groups: [] };
  const identity: import('../shared/types').ReviewSourceIdentity = {
    mode: 'git',
    sourceRoot: '/repo',
    invocationCwd: '/repo',
    gitDiffArgv: ['base', 'head'],
    pathPrefix: '',
    oldSide: { kind: 'commit', sha: 'base' },
    newSide: { kind: 'commit', sha: 'head' },
  };
  function opened(overrides: Partial<GuideReview> = {}): GuideReview {
    return {
      payload: {
        files: [
          { oldPath: 'a.ts', newPath: 'a.ts', hunks: [], changeType: 'modified', isBinary: false },
        ],
        source: { type: 'git', gitDiffArgs: 'base head', repository: '/repo' },
      },
      identity,
      guide,
      config: { ...DEFAULT_CONFIG, showUntracked: false },
      remote: null,
      ...overrides,
    };
  }

  it('opens the guide with the launch directory, output and resume paths, then commits its diff, guide and configuration', async () => {
    const { desktop, operations, plan } = fixture();
    plan.source = { mode: 'guide', path: '/guides/step.guide.xml' };
    plan.resumeFrom = 'previous.xml';
    const review = opened();
    operations.openGuide = vi.fn(async () => review);
    const confirm = vi.fn(async () => true);
    const owner = new AbortController();
    await expect(initializeSession(desktop, owner.signal, confirm, operations)).resolves.toBe(true);

    expect(operations.openGuide).toHaveBeenCalledWith('/guides/step.guide.xml', {
      cwd: desktop.cwd,
      config: plan.config,
      outputPath: plan.output.path,
      resumePath: `${desktop.cwd}/previous.xml`,
      signal: owner.signal,
      openRemote: expect.any(Function),
    });
    expect(operations.loadLocal).not.toHaveBeenCalled();
    expect(operations.loadRemote).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith(review.payload, review.config);
    expect(desktop.review.diffData).toBe(review.payload);
    expect(desktop.review.sourceIdentity).toBe(identity);
    expect(desktop.review.guideData).toBe(guide);
    expect(desktop.review.config).toBe(review.config);
    expect(desktop.remoteInfo).toBeNull();
    expect(operations.resume).toHaveBeenCalledWith(
      desktop.review,
      `${desktop.cwd}/previous.xml`,
      owner.signal
    );
  });

  it('keeps a PR/MR guide session owned by the remote lifetime until disposal', async () => {
    const { desktop, operations, plan } = fixture();
    plan.source = { mode: 'guide', path: '/guides/pr.guide.xml' };
    const cleanup = vi.fn(async () => {});
    const thread = {
      id: 'remote-1',
      filePath: 'a.ts',
      lineRange: { side: 'new' as const, start: 1, end: 1 },
      body: 'From the forge.',
      category: 'note',
      suggestion: null,
    };
    const remote = {
      remoteUrl: 'https://github.com/example/repo/pull/1',
      remoteBaseSha: 'base',
      remoteHeadSha: 'head',
      remoteForge: 'github' as const,
      temporaryClone: true,
      threadSyncAvailable: true,
    };
    const result = {
      payload: opened().payload,
      identity: { ...identity, mode: 'remote' as const },
      session: {
        remote,
        cleanup,
        fetchedComments: [thread],
        fetchedThreads: [],
        repoPath: '/clone',
        gitDiffArgs: ['base...head'],
        mode: 'temp-clone' as const,
        forgeUrl: {
          forge: 'github' as const,
          host: 'github.com',
          owner: 'example',
          repo: 'repo',
          number: 1,
        },
      },
    } as unknown as RemoteBootstrapResult;
    operations.openGuide = vi.fn<StartupOperations['openGuide']>(async (_path, options) => {
      const acquired = await options.openRemote(async () => result);
      return opened({ payload: acquired.payload, identity: acquired.identity, remote: acquired });
    });
    await expect(initializeSession(desktop, undefined, async () => true, operations)).resolves.toBe(
      true
    );

    expect(desktop.remoteInfo).toBe(remote);
    expect(desktop.review.guideData).toBe(guide);
    expect(desktop.review.resumeComments).toEqual([thread]);
    // No resume document records a head, so there is nothing to drift from.
    expect(desktop.review.resumeRemoteDrift).toBeNull();
    expect(cleanup).not.toHaveBeenCalled();
    await desktop.remote.dispose('done');
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it('fails startup on a guide refusal before committing any review state', async () => {
    const { desktop, operations, plan } = fixture();
    plan.source = { mode: 'guide', path: '/guides/stale.guide.xml' };
    const refusal = new GuideModeError(
      'commits-not-found',
      '/guides/stale.guide.xml',
      'Cannot load guide /guides/stale.guide.xml: guide commits not found in this repository.'
    );
    operations.openGuide = vi.fn(async () => {
      throw refusal;
    });
    const confirm = vi.fn(async () => true);
    await expect(initializeSession(desktop, undefined, confirm, operations)).rejects.toBe(refusal);
    expect(confirm).not.toHaveBeenCalled();
    expect(desktop.review.diffData).toBeNull();
    expect(desktop.review.guideData).toBeNull();
    expect(operations.resume).not.toHaveBeenCalled();
  });

  it('leaves a declined guide review uncommitted', async () => {
    const { desktop, operations, plan } = fixture();
    plan.source = { mode: 'guide', path: '/guides/step.guide.xml' };
    operations.openGuide = vi.fn(async () => opened());
    await expect(
      initializeSession(desktop, undefined, async () => false, operations)
    ).resolves.toBe(false);
    expect(desktop.review.diffData).toBeNull();
    expect(desktop.review.guideData).toBeNull();
  });
});
