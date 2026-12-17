import { expect, it, vi } from 'vitest';
import { mkdtemp, realpath, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gitSync, GIT_REPO_ENV_VARS } from '../../packages/core/src/test-support/git-env';
const calls = vi.hoisted(() => ({
  source: vi.fn(),
  load: vi.fn(),
  config: {} as { guideFile?: string },
  outputPath: null as string | null,
  guidePath: null as string | null,
  resumeFrom: null as string | null,
}));
vi.mock('../../packages/core/src/config', async () => {
  const { DEFAULT_CONFIG } = await import('../../packages/react/src/config-defaults');
  return {
    loadConfigWithProvenance: () => ({
      config: { ...DEFAULT_CONFIG, ...calls.config },
      provenance: Object.fromEntries(Object.keys(DEFAULT_CONFIG).map(key => [key, 'default'])),
      sources: [],
    }),
  };
});
vi.mock('./cli', () => ({
  parseCliInvocation: async () => ({
    gitDiffArgs: [],
    outputPath: calls.outputPath,
    remoteUrl: null,
    resumeFrom: calls.resumeFrom,
    guidePath: calls.guidePath,
  }),
}));
vi.mock('./presentation', () => ({ confirmPayload: vi.fn(async () => true) }));
vi.mock('../../packages/core/src/startup-mode', () => ({
  resolveStartupSource: () => {
    throw new Error('synchronous probe invoked');
  },
  resolveStartupSourceAsync: calls.source,
}));
vi.mock('../../packages/core/src/startup', async importOriginal => ({
  ...(await importOriginal<typeof import('../../packages/core/src/startup')>()),
  loadLocalReview: calls.load,
}));
import { initializeSession } from './startup';
import { createDesktopSession } from './desktop-session';
import { defaultStartupOperations } from './startup-operations';
const GUIDE = `<?xml version="1.0" encoding="UTF-8"?>
<guide xmlns="urn:self-review-guide:v2"><overview>Session orientation.</overview>
<group name="Source"><rationale>Begin here.</rationale>
<slice path="a.ts"><description>Source file.</description></slice></group></guide>`;
it('uses asynchronous probes and threads the startup owner through the sixth load argument', async () => {
  const desktop = createDesktopSession(process.cwd());
  calls.source.mockResolvedValue({ mode: 'welcome' });
  calls.load.mockResolvedValue({
    payload: { files: [], source: { type: 'welcome' } },
    identity: null,
  });
  const abort = new AbortController();
  await expect(initializeSession(desktop, abort.signal)).resolves.toBe(true);
  expect(calls.source).toHaveBeenCalledWith([], process.cwd(), {
    signal: abort.signal,
    timeoutMs: 30_000,
  });
  expect(calls.load).toHaveBeenCalledWith(
    { mode: 'welcome' },
    [],
    expect.anything(),
    process.cwd(),
    expect.any(Function),
    { signal: abort.signal, timeoutMs: 30_000 }
  );
});
it('does not commit a completed local load after startup cancellation', async () => {
  const desktop = createDesktopSession(process.cwd());
  calls.source.mockResolvedValue({ mode: 'welcome' });
  const abort = new AbortController();
  const reason = new Error('startup expired');
  calls.load.mockImplementation(async () => {
    abort.abort(reason);
    return { payload: { files: [], source: { type: 'welcome' } }, identity: null };
  });
  await expect(initializeSession(desktop, abort.signal)).rejects.toBe(reason);
  expect(desktop.review.diffData).toBeNull();
});

it('loads no guide in legacy mode, even with guide-file or a sidecar next to the output', async () => {
  const root = await mkdtemp(join(tmpdir(), 'desktop-guide-cwd-'));
  try {
    calls.config.guideFile = 'orientation.xml';
    for (const name of ['orientation.xml', 'review.guide.xml'])
      await writeFile(join(root, name), GUIDE);
    calls.source.mockResolvedValue({ mode: 'directory', path: root });
    calls.load.mockResolvedValue({
      payload: {
        files: [
          { oldPath: 'a.ts', newPath: 'a.ts', hunks: [], changeType: 'added', isBinary: false },
        ],
        source: { type: 'directory', sourcePath: root },
      },
      identity: null,
    });
    const desktop = createDesktopSession(root);
    await expect(initializeSession(desktop, undefined, async () => true)).resolves.toBe(true);
    expect(desktop.review.diffData?.files).toHaveLength(1);
    expect(desktop.review.guideData).toBeNull();
  } finally {
    delete calls.config.guideFile;
    await rm(root, { recursive: true, force: true });
  }
});

it('plans guide mode without the source probe and carries startup cancellation into the open', async () => {
  const cwd = process.cwd();
  calls.guidePath = '/guides/step.guide.xml';
  const desktop = createDesktopSession(cwd);
  const owner = new AbortController();
  const reason = new Error('Desktop startup closed');
  const openGuide = vi.fn<typeof defaultStartupOperations.openGuide>(
    (_path, options) =>
      new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(options.signal.reason), {
          once: true,
        });
      })
  );
  try {
    const failure = initializeSession(desktop, owner.signal, async () => true, {
      ...defaultStartupOperations,
      openGuide,
    }).catch((error: unknown) => error);
    await vi.waitFor(() => expect(openGuide).toHaveBeenCalledOnce());
    expect(openGuide.mock.calls[0][0]).toBe('/guides/step.guide.xml');
    expect(openGuide.mock.calls[0][1].signal).toBe(owner.signal);
    expect(calls.source).not.toHaveBeenCalled();
    owner.abort(reason);
    expect(await failure).toBe(reason);
    expect(desktop.review.diffData).toBeNull();
    expect(desktop.review.guideData).toBeNull();
  } finally {
    calls.guidePath = null;
  }
});

it('loads exactly the pinned commits of a guide through the default operations', async () => {
  const actual = await vi.importActual<typeof import('../../packages/core/src/startup')>(
    '../../packages/core/src/startup'
  );
  calls.load.mockImplementation(actual.loadLocalReview);
  const root = await realpath(await mkdtemp(join(tmpdir(), 'desktop-guide-pinned-')));
  const saved = GIT_REPO_ENV_VARS.map(name => [name, process.env[name]] as const);
  for (const [name] of saved) delete process.env[name];
  try {
    const git = (...args: string[]) => gitSync(args, { cwd: root }).trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
    git('config', 'commit.gpgsign', 'false');
    await writeFile(join(root, 'a.ts'), 'base\n');
    git('add', '-A');
    git('commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD');
    await writeFile(join(root, 'a.ts'), 'head\n');
    git('commit', '-qam', 'head');
    const head = git('rev-parse', 'HEAD');
    await writeFile(join(root, 'a.ts'), 'later\n');
    await writeFile(join(root, 'b.ts'), 'later\n');
    git('add', '-A');
    git('commit', '-qm', 'later');
    await writeFile(join(root, 'a.ts'), 'dirty\n');
    const guidePath = join(root, 'step.guide.xml');
    await writeFile(
      guidePath,
      GUIDE.replace('<guide ', `<guide base-sha="${base}" head-sha="${head}" `)
    );
    calls.guidePath = guidePath;
    calls.outputPath = 'out/step.review.xml';

    const desktop = createDesktopSession(root);
    await expect(initializeSession(desktop, undefined, async () => true)).resolves.toBe(true);
    expect(calls.source).not.toHaveBeenCalled();
    expect(desktop.output).toEqual({ path: join(root, 'out/step.review.xml'), origin: 'explicit' });
    expect(desktop.review.diffData?.source).toEqual({
      type: 'git',
      gitDiffArgs: `${base} ${head}`,
      repository: root,
    });
    expect(desktop.review.diffData?.files.map(file => file.newPath)).toEqual(['a.ts']);
    expect(desktop.review.sourceIdentity?.newSide).toEqual({ kind: 'commit', sha: head });
    expect(desktop.review.guideData?.overview).toBe('Session orientation.');
    expect(desktop.review.guideData?.groups[0].slices.map(slice => slice.path)).toEqual(['a.ts']);
  } finally {
    calls.guidePath = null;
    calls.outputPath = null;
    for (const [name, value] of saved) if (value !== undefined) process.env[name] = value;
    await rm(root, { recursive: true, force: true });
  }
});

it('commits the explicit local load capability while preserving public aliases', async () => {
  const { loadLocalReview } = await vi.importActual<
    typeof import('../../packages/core/src/startup')
  >('../../packages/core/src/startup');
  const root = await mkdtemp(join(tmpdir(), 'desktop-loaded-capability-'));
  try {
    await writeFile(join(root, 'source.txt'), 'reviewed\n');
    const loaded = await loadLocalReview(
      { mode: 'directory', sourcePath: root },
      [],
      { ignore: [] },
      root,
      () => {}
    );
    calls.source.mockResolvedValue({ mode: 'directory', sourcePath: root });
    calls.load.mockResolvedValue(loaded);
    const desktop = createDesktopSession(root);
    await expect(initializeSession(desktop, undefined, async () => true)).resolves.toBe(true);
    expect(desktop.review.loadedReview).toBe(loaded.loadedReview);
    expect(desktop.review.sourceIdentity).toBe(loaded.identity);
    expect(desktop.review.diffData).toBe(loaded.payload);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('resolves the startup output target from the command line, else from configuration', async () => {
  const cwd = process.cwd();
  calls.source.mockResolvedValue({ mode: 'welcome' });
  const signal = new AbortController().signal;
  try {
    calls.outputPath = null;
    expect((await defaultStartupOperations.prepare(cwd, signal)).output).toEqual({
      path: join(cwd, 'review.xml'),
      origin: 'inherited',
      baseDir: cwd,
    });
    calls.outputPath = 'out/step.review.xml';
    expect((await defaultStartupOperations.prepare(cwd, signal)).output).toEqual({
      path: join(cwd, 'out/step.review.xml'),
      origin: 'explicit',
    });
    calls.outputPath = '/tmp/elsewhere.review.xml';
    expect((await defaultStartupOperations.prepare(cwd, signal)).output).toEqual({
      path: '/tmp/elsewhere.review.xml',
      origin: 'explicit',
    });
  } finally {
    calls.outputPath = null;
  }
});
