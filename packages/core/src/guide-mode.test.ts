// Guide-mode detection, loading and classification against real temp files and the real
// xmllint-wasm validator: the sniff, the bounded read and the schema are the behavior under test.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { GuideProvenance, ReviewGuide } from './types';
import { isCommandCancelled } from './forge-provider';
import { MAX_GUIDE_BYTES } from './input-budgets';
import {
  classifyGuideSource,
  detectGuideInvocation,
  detectGuideInvocationInArgs,
  GuideModeError,
  loadGuideDocument,
} from './guide-mode';

const BASE = 'a'.repeat(40);
const HEAD = 'b'.repeat(40);
const FINGERPRINT = 'c'.repeat(64);
const GUIDE_PATH = '/work/review.guide.xml';
const GUIDE_ROOT = '<guide xmlns="urn:self-review-guide:v2"';

function guideXml(attributes = ''): string {
  return `<?xml version="1.0"?>\n${GUIDE_ROOT} ${attributes}>\n  <overview>Adds retry logic.</overview>\n</guide>`;
}

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'guide-mode-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function write(name: string, content: string | Buffer): string {
  const path = join(dir, name);
  writeFileSync(path, content);
  return path;
}

function special(create: (path: string) => unknown): string {
  const path = join(dir, 'special.guide.xml');
  create(path);
  return path;
}

/** The GuideModeError a call throws or rejects with; checks the one-line message names the guide. */
async function refusal(run: () => unknown, path = GUIDE_PATH): Promise<GuideModeError> {
  const error = await (async () => run())().then(
    () => null,
    (caught: unknown) => caught
  );
  expect(error).toBeInstanceOf(GuideModeError);
  expect((error as Error).message).toContain(path);
  expect((error as Error).message).not.toContain('\n');
  return error as GuideModeError;
}

async function cancelled(run: (signal: AbortSignal) => Promise<unknown>): Promise<boolean> {
  return isCommandCancelled(await run(AbortSignal.abort()).catch((caught: unknown) => caught));
}

describe('detectGuideInvocation', () => {
  it('detects a lone guide positional, resolved against cwd', async () => {
    write('review.guide.xml', guideXml());
    await expect(detectGuideInvocation(['review.guide.xml'], [], { cwd: dir })).resolves.toEqual({
      kind: 'guide',
      path: join(dir, 'review.guide.xml'),
    });
  });

  it('sniffs past a BOM, comments and a prefixed root', async () => {
    const path = write(
      'prefixed.xml',
      '\uFEFF<?xml version="1.0"?>\n<!-- written by the guide skill -->\n' +
        "<sg:guide xmlns:sg='urn:self-review-guide:v2'></sg:guide>"
    );
    await expect(detectGuideInvocation([path], [])).resolves.toEqual({ kind: 'guide', path });
  });

  it.each<[string, () => [string[], string[]]]>([
    ['a guide after --', () => [[], [write('g.xml', guideXml())]]],
    ['two positionals', () => [[write('g.xml', guideXml()), 'HEAD'], []]],
    ['review XML', () => [[write('r.xml', '<review xmlns="urn:self-review:v3"/>')], []]],
    ['a v1 guide', () => [[write('v1.xml', '<guide xmlns="urn:self-review-guide:v1"/>')], []]],
    [
      'a foreign prefix binding',
      () => [[write('x.xml', `<x:guide xmlns="urn:self-review-guide:v2" xmlns:x="urn:o"/>`)], []],
    ],
    [
      'a namespace past the sniff',
      () => [[write('late.xml', `<root>${' '.repeat(5000)}${GUIDE_ROOT}/></root>`)], []],
    ],
    ['a missing path', () => [[join(dir, 'missing.xml')], []]],
    ['a directory', () => [[special(path => mkdirSync(path))], []]],
    ['a FIFO, without blocking', () => [[special(path => execFileSync('mkfifo', [path]))], []]],
  ])('keeps %s in legacy mode', async (_name, arrange) => {
    const [before, after] = arrange();
    await expect(detectGuideInvocation(before, after)).resolves.toEqual({ kind: 'legacy' });
  });

  it('keeps a guide after -- in one argv in legacy mode', async () => {
    const path = write('review.guide.xml', guideXml());
    await expect(detectGuideInvocationInArgs(['--', path])).resolves.toEqual({ kind: 'legacy' });
  });

  it('refuses diff arguments next to a guide', async () => {
    const path = write('review.guide.xml', guideXml());
    for (const run of [
      () => detectGuideInvocation([path], ['src/']),
      () => detectGuideInvocationInArgs(['--stat', path]),
    ]) {
      expect((await refusal(run, path)).code).toBe('extra-arguments');
    }
  });

  it('honours an injected probe and propagates cancellation', async () => {
    const seen: string[] = [];
    const probe = {
      readPrefix: async (path: string) => (seen.push(path), Buffer.from(guideXml())),
    };
    await expect(detectGuideInvocation(['g.xml'], [], { cwd: '/virtual', probe })).resolves.toEqual(
      { kind: 'guide', path: '/virtual/g.xml' }
    );
    expect(seen).toEqual(['/virtual/g.xml']);

    const path = write('review.guide.xml', guideXml());
    expect(await cancelled(signal => detectGuideInvocation([path], [], { signal }))).toBe(true);
  });
});

describe('loadGuideDocument', () => {
  it('returns the validated guide with its provenance', async () => {
    const path = write('review.guide.xml', guideXml(`base-sha="${BASE}" head-sha="${HEAD}"`));
    await expect(loadGuideDocument(path)).resolves.toEqual({
      overview: 'Adds retry logic.',
      groups: [],
      provenance: { baseSha: BASE, headSha: HEAD },
    } satisfies ReviewGuide);
  });

  it.each<[string, () => string, string]>([
    ['schema-invalid', () => write('bad.xml', guideXml('head-sha="HEAD"')), 'invalid-guide'],
    [
      'oversized',
      () => write('big.xml', Buffer.alloc(MAX_GUIDE_BYTES + 1, 0x20)),
      'guide-too-large',
    ],
    ['missing', () => join(dir, 'missing.xml'), 'unreadable-guide'],
    ['non-regular', () => dir, 'unreadable-guide'],
  ])('refuses a %s guide', async (_name, arrange, code) => {
    const path = arrange();
    expect((await refusal(() => loadGuideDocument(path), path)).code).toBe(code);
  });

  it('propagates cancellation', async () => {
    const path = write('review.guide.xml', guideXml());
    expect(await cancelled(signal => loadGuideDocument(path, { signal }))).toBe(true);
  });

  it('refuses a guide that is also the output path, which publishing would overwrite', async () => {
    const path = write('review.xml', guideXml(`base-sha="${BASE}" head-sha="${HEAD}"`));
    const load = (outputPath: string) => loadGuideDocument(path, { outputPath });
    expect((await refusal(() => load(join(dir, '.', 'review.xml')), path)).code).toBe(
      'guide-is-output'
    );
    await expect(load(join(dir, 'missing-review.xml'))).resolves.toBeDefined();
  });
});

describe('classifyGuideSource', () => {
  const classify = (provenance?: GuideProvenance) =>
    classifyGuideSource({ groups: [], provenance }, GUIDE_PATH);
  const remote = { remoteUrl: 'u', remoteForge: 'github', remoteBaseSha: BASE } as const;

  it.each<[string, GuideProvenance, unknown]>([
    [
      'a committed guide',
      { baseSha: BASE, headSha: HEAD, repository: '/repo', gitDiffArgs: 'main...b' },
      { kind: 'local-committed', baseSha: BASE, headSha: HEAD, repository: '/repo' },
    ],
    [
      'a staged guide, pinning the base in the loader args',
      { baseSha: BASE, diffFingerprint: FINGERPRINT, gitDiffArgs: '--staged' },
      {
        kind: 'local-uncommitted',
        baseSha: BASE,
        fingerprint: FINGERPRINT,
        diffArgs: ['--staged', BASE],
      },
    ],
    [
      'a working-tree guide, replacing the label revision with the base',
      { baseSha: BASE, diffFingerprint: FINGERPRINT, gitDiffArgs: 'HEAD' },
      { kind: 'local-uncommitted', baseSha: BASE, fingerprint: FINGERPRINT, diffArgs: [BASE] },
    ],
    [
      'a remote guide',
      { ...remote, remoteHeadSha: 'd'.repeat(64), repository: '/repo' },
      { kind: 'remote', url: 'u', forge: 'github', baseSha: BASE, headSha: 'd'.repeat(64) },
    ],
  ])('classifies %s', (_name, provenance, expected) => {
    expect(classify(provenance)).toEqual(expected);
  });

  it.each<[string, GuideProvenance | undefined, string, string[]]>([
    ['no provenance', undefined, 'missing-provenance', ['base-sha']],
    ['a label only', { gitDiffArgs: 'main..b' }, 'missing-provenance', ['base-sha']],
    ['base-sha alone', { baseSha: BASE }, 'missing-provenance', ['head-sha', 'diff-fingerprint']],
    ['head-sha alone', { headSha: HEAD }, 'missing-provenance', ['base-sha']],
    [
      'a partial remote',
      { remoteUrl: 'u', remoteBaseSha: BASE },
      'missing-provenance',
      ['remote-forge', 'remote-head-sha'],
    ],
    ['a non-hex remote SHA', { ...remote, remoteHeadSha: 'main' }, 'invalid-provenance', []],
    [
      'an uppercase remote SHA',
      { ...remote, remoteHeadSha: 'B'.repeat(40) },
      'invalid-provenance',
      [],
    ],
    [
      'head-sha with a fingerprint',
      { baseSha: BASE, headSha: HEAD, diffFingerprint: FINGERPRINT },
      'invalid-provenance',
      [],
    ],
    [
      'remote and local SHAs together',
      { ...remote, remoteHeadSha: HEAD, baseSha: BASE },
      'invalid-provenance',
      [],
    ],
  ])('refuses %s', async (_name, provenance, code, named) => {
    const error = await refusal(() => classify(provenance));
    expect(error.code).toBe(code);
    expect(error.message).toContain('regenerate');
    for (const name of named) expect(error.message).toContain(name);
  });

  it.each([
    'main -- src/',
    'HEAD~1 src/a.ts HEAD',
    '-R main..b',
    '--relative',
    'a..b c',
    "'unterminated",
    "HEAD 'src/*.ts'",
  ])('refuses the label %j', async label => {
    const error = await refusal(() =>
      classify({ baseSha: BASE, headSha: HEAD, gitDiffArgs: label })
    );
    expect(error.code).toBe('unsupported-label');
  });

  it.each(['main..feature', 'main...feature', 'v1 v2', '--cached', '--staged HEAD', 'HEAD'])(
    'accepts the label %j',
    label => {
      expect(classify({ baseSha: BASE, headSha: HEAD, gitDiffArgs: label }).kind).toBe(
        'local-committed'
      );
    }
  );
});
