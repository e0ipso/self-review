// Host wiring only: core's guide-mode and guide-local tests cover refusals and the pinned diff.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GuideModeError } from '../../packages/core/src/guide-mode';
import { loadGuidedLocalReview } from '../../packages/core/src/guide-local';
import { bootstrapRemoteDiff } from '../../packages/core/src/remote-mode';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import { DEFAULT_CONFIG } from '../../packages/react/src/config-defaults';
import { openGuideReview } from './guide-opening';
import type { GuideOpeningOptions } from './guide-opening';

vi.mock('../../packages/core/src/guide-local', () => ({ loadGuidedLocalReview: vi.fn() }));
vi.mock('../../packages/core/src/remote-mode', () => ({ bootstrapRemoteDiff: vi.fn() }));

const URL = 'https://github.com/example/repo/pull/7';
const BASE = 'a'.repeat(40);
const HEAD = 'b'.repeat(40);
const remoteAttributes = `remote-url="${URL}" remote-base-sha="${BASE}" remote-head-sha="${HEAD}"`;
let tmp: string;

function writeGuide(attributes: string): string {
  const path = join(tmp, 'step.guide.xml');
  writeFileSync(
    path,
    `<guide xmlns="urn:self-review-guide:v2" ${attributes}><group name="Changes">` +
      '<rationale>Start here.</rationale><slice path="b.txt"><description>Added.</description>' +
      '</slice></group></guide>'
  );
  return path;
}

function options(overrides: Partial<GuideOpeningOptions> = {}): GuideOpeningOptions {
  return {
    cwd: tmp,
    config: DEFAULT_CONFIG,
    outputPath: join(tmp, 'review.xml'),
    resumePath: null,
    signal: new AbortController().signal,
    openRemote: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'desktop-guide-open-'));
});
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
  vi.clearAllMocks();
});

it('loads a local guide with self-review files excluded and passes its warnings through', async () => {
  const guidePath = writeGuide(`base-sha="${BASE}" diff-fingerprint="${'0'.repeat(64)}"`);
  const payload = { files: [], source: { type: 'welcome' as const }, diagnostics: ['changed'] };
  const loaded = { payload, identity: null, guide: { groups: [] }, config: DEFAULT_CONFIG };
  vi.mocked(loadGuidedLocalReview).mockResolvedValue(loaded as never);
  const signal = new AbortController().signal;

  const opened = await openGuideReview(
    guidePath,
    options({ resumePath: join(tmp, 'old.xml'), signal })
  );

  expect(loadGuidedLocalReview).toHaveBeenCalledWith(
    expect.objectContaining({ guidePath, source: expect.objectContaining({ baseSha: BASE }) }),
    DEFAULT_CONFIG,
    tmp,
    expect.any(Function),
    {
      signal,
      timeoutMs: 30_000,
      fingerprintExclusions: [guidePath, join(tmp, 'review.xml'), join(tmp, 'old.xml')],
    }
  );
  expect(opened).toMatchObject({ payload, guide: loaded.guide, remote: null });
});

it('bootstraps the pinned PR/MR SHAs under the caller-owned remote lifetime', async () => {
  const guidePath = writeGuide(`${remoteAttributes} remote-forge="github"`);
  const files = [
    { oldPath: 'b.txt', newPath: 'b.txt', hunks: [], changeType: 'added', isBinary: false },
  ];
  const result = {
    payload: { files },
    identity: {},
    session: {},
  } as unknown as RemoteBootstrapResult;
  vi.mocked(bootstrapRemoteDiff).mockResolvedValue(result);
  const lifetime = new AbortController();
  const openRemote = vi.fn<GuideOpeningOptions['openRemote']>(bootstrap => bootstrap(lifetime));

  const opened = await openGuideReview(guidePath, options({ openRemote }));

  expect(openRemote).toHaveBeenCalledOnce();
  expect(bootstrapRemoteDiff).toHaveBeenCalledWith(
    URL,
    tmp,
    DEFAULT_CONFIG.ignore,
    {},
    {
      signal: expect.any(AbortSignal),
      pinned: { baseSha: BASE, headSha: HEAD },
    }
  );
  lifetime.abort();
  expect(vi.mocked(bootstrapRemoteDiff).mock.calls[0][4]?.signal?.aborted).toBe(true);
  expect(opened).toMatchObject({ payload: result.payload, remote: result });
  expect(opened.guide.groups[0].slices.map(slice => slice.path)).toEqual(['b.txt']);
});

it.each([
  ['a forge that contradicts the URL', `${remoteAttributes} remote-forge="gitlab"`],
  [
    'an unrecognized URL',
    `remote-url="https://example.com/x" remote-forge="github" remote-base-sha="${BASE}" remote-head-sha="${HEAD}"`,
  ],
])('refuses %s before opening anything', async (_name, attributes) => {
  const guidePath = writeGuide(attributes);
  const openRemote = vi.fn();
  const failure = await openGuideReview(guidePath, options({ openRemote })).catch(e => e);
  expect(failure).toBeInstanceOf(GuideModeError);
  expect(failure).toMatchObject({ code: 'invalid-provenance', guidePath });
  expect(openRemote).not.toHaveBeenCalled();
});
