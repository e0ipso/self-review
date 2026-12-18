import { expect, it, vi } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const calls = vi.hoisted(() => ({
  source: vi.fn(),
  load: vi.fn(),
  outputPath: null as string | null,
  guidePath: null as string | null,
}));
vi.mock('../../packages/core/src/config', async () => {
  const { DEFAULT_CONFIG } = await import('../../packages/react/src/config-defaults');
  return {
    loadConfigWithProvenance: () => ({
      config: { ...DEFAULT_CONFIG },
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
    resumeFrom: null,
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
