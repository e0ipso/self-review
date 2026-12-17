// Guide-mode detection, loading and classification against real temp files and the real
// xmllint-wasm validator: the sniff, the bounded read and the schema are the behavior under test.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'fs';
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

function guideXml(attributes = '', root = '<guide xmlns="urn:self-review-guide:v2"'): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `${root} ${attributes}>`,
    '  <overview>Adds retry logic.</overview>',
    '</guide>',
  ].join('\n');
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

async function rejection(promise: Promise<unknown>): Promise<GuideModeError> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught
  );
  expect(error).toBeInstanceOf(GuideModeError);
  return error as GuideModeError;
}

function thrown(run: () => unknown): GuideModeError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(GuideModeError);
    return error as GuideModeError;
  }
  throw new Error('expected a GuideModeError');
}

describe('detectGuideInvocation', () => {
  it('detects a lone guide positional, resolved against cwd', async () => {
    write('review.guide.xml', guideXml(`base-sha="${BASE}"`));

    await expect(detectGuideInvocation(['review.guide.xml'], [], { cwd: dir })).resolves.toEqual({
      kind: 'guide',
      path: join(dir, 'review.guide.xml'),
    });
  });

  it('sniffs past a BOM, comments and a prefixed root', async () => {
    const path = write(
      'prefixed.xml',
      Buffer.concat([
        Buffer.from([0xef, 0xbb, 0xbf]),
        Buffer.from(
          '<?xml version="1.0"?>\n<!-- written by the guide skill -->\n' +
            "<sg:guide xmlns:sg='urn:self-review-guide:v2'></sg:guide>"
        ),
      ])
    );

    await expect(detectGuideInvocation([path], [])).resolves.toEqual({ kind: 'guide', path });
  });

  it('keeps a guide after -- in legacy mode', async () => {
    const path = write('review.guide.xml', guideXml());

    await expect(detectGuideInvocation([], [path])).resolves.toEqual({ kind: 'legacy' });
    await expect(detectGuideInvocationInArgs(['--', path])).resolves.toEqual({ kind: 'legacy' });
  });

  it('keeps two positionals in legacy mode', async () => {
    const path = write('review.guide.xml', guideXml());

    await expect(detectGuideInvocation([path, 'HEAD'], [])).resolves.toEqual({ kind: 'legacy' });
  });

  it('keeps non-guide XML, a foreign prefix binding and missing paths in legacy mode', async () => {
    const review = write('review.xml', '<review xmlns="urn:self-review:v3"></review>');
    const v1 = write('v1.xml', '<guide xmlns="urn:self-review-guide:v1"></guide>');
    const wrongPrefix = write(
      'wrong-prefix.xml',
      '<x:guide xmlns="urn:self-review-guide:v2" xmlns:x="urn:other"></x:guide>'
    );
    const late = write(
      'late.xml',
      `<root>${' '.repeat(5000)}<guide xmlns="urn:self-review-guide:v2"/></root>`
    );

    for (const path of [review, v1, wrongPrefix, late, join(dir, 'missing.xml')]) {
      await expect(detectGuideInvocation([path], [])).resolves.toEqual({ kind: 'legacy' });
    }
  });

  it('keeps a directory and a FIFO in legacy mode without blocking', async () => {
    const sub = join(dir, 'sub.guide.xml');
    mkdirSync(sub);
    const fifo = join(dir, 'pipe.guide.xml');
    execFileSync('mkfifo', [fifo]);

    await expect(detectGuideInvocation([sub], [])).resolves.toEqual({ kind: 'legacy' });
    await expect(detectGuideInvocation([fifo], [])).resolves.toEqual({ kind: 'legacy' });
  });

  it('refuses diff arguments next to a guide', async () => {
    const path = write('review.guide.xml', guideXml());

    const afterSeparator = await rejection(detectGuideInvocation([path], ['src/']));
    expect(afterSeparator.code).toBe('extra-arguments');
    expect(afterSeparator.message).toContain(path);
    expect(afterSeparator.message).not.toContain('\n');

    const option = await rejection(detectGuideInvocationInArgs(['--stat', path]));
    expect(option.code).toBe('extra-arguments');
  });

  it('honours an injected probe and propagates cancellation', async () => {
    const seen: string[] = [];
    const probe = {
      async readPrefix(path: string) {
        seen.push(path);
        return { kind: 'ok' as const, content: Buffer.from(guideXml()) };
      },
    };
    await expect(detectGuideInvocation(['g.xml'], [], { cwd: '/virtual', probe })).resolves.toEqual(
      { kind: 'guide', path: '/virtual/g.xml' }
    );
    expect(seen).toEqual(['/virtual/g.xml']);

    const controller = new AbortController();
    controller.abort();
    const path = write('review.guide.xml', guideXml());
    const error = await detectGuideInvocation([path], [], { signal: controller.signal }).catch(
      (caught: unknown) => caught
    );
    expect(isCommandCancelled(error)).toBe(true);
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

  it('refuses a schema-invalid guide', async () => {
    const path = write('review.guide.xml', guideXml('head-sha="HEAD"'));

    const error = await rejection(loadGuideDocument(path));
    expect(error.code).toBe('invalid-guide');
    expect(error.message).toContain(path);
    expect(error.message).not.toContain('\n');
  });

  it('refuses an oversized, unreadable or non-regular guide', async () => {
    const big = write('big.xml', Buffer.alloc(MAX_GUIDE_BYTES + 1, 0x20));
    expect((await rejection(loadGuideDocument(big))).code).toBe('guide-too-large');
    expect((await rejection(loadGuideDocument(join(dir, 'missing.xml')))).code).toBe(
      'unreadable-guide'
    );
    expect((await rejection(loadGuideDocument(dir))).code).toBe('unreadable-guide');
  });

  it('propagates cancellation', async () => {
    const path = write('review.guide.xml', guideXml());
    const controller = new AbortController();
    controller.abort();

    const error = await loadGuideDocument(path, { signal: controller.signal }).catch(
      (caught: unknown) => caught
    );
    expect(isCommandCancelled(error)).toBe(true);
  });
});

function guideWith(provenance: GuideProvenance): ReviewGuide {
  return { groups: [], provenance };
}

describe('classifyGuideSource', () => {
  it('classifies a committed guide', () => {
    expect(
      classifyGuideSource(
        guideWith({ baseSha: BASE, headSha: HEAD, repository: '/repo', gitDiffArgs: 'main...b' }),
        GUIDE_PATH
      )
    ).toEqual({ kind: 'local-committed', baseSha: BASE, headSha: HEAD, repository: '/repo' });
  });

  it('classifies an uncommitted guide with the base pinned in the loader args', () => {
    expect(
      classifyGuideSource(
        guideWith({ baseSha: BASE, diffFingerprint: FINGERPRINT, gitDiffArgs: '--staged' }),
        GUIDE_PATH
      )
    ).toEqual({
      kind: 'local-uncommitted',
      baseSha: BASE,
      fingerprint: FINGERPRINT,
      diffArgs: ['--staged', BASE],
    });
    expect(
      classifyGuideSource(
        guideWith({ baseSha: BASE, diffFingerprint: FINGERPRINT, gitDiffArgs: 'HEAD' }),
        GUIDE_PATH
      )
    ).toMatchObject({ kind: 'local-uncommitted', diffArgs: [BASE] });
  });

  it('classifies a remote guide', () => {
    const url = 'https://github.com/o/r/pull/7';
    expect(
      classifyGuideSource(
        guideWith({
          remoteUrl: url,
          remoteForge: 'github',
          remoteBaseSha: BASE,
          remoteHeadSha: 'd'.repeat(64),
          repository: '/repo',
        }),
        GUIDE_PATH
      )
    ).toEqual({
      kind: 'remote',
      url,
      forge: 'github',
      baseSha: BASE,
      headSha: 'd'.repeat(64),
    });
  });

  it.each<[string, GuideProvenance | undefined, string[]]>([
    ['no provenance', undefined, ['base-sha']],
    ['a label only', { gitDiffArgs: 'main..b' }, ['base-sha']],
    ['base-sha alone', { baseSha: BASE }, ['head-sha', 'diff-fingerprint']],
    ['head-sha alone', { headSha: HEAD }, ['base-sha']],
    [
      'a partial remote',
      { remoteUrl: 'https://x/pull/1', remoteBaseSha: BASE },
      ['remote-forge', 'remote-head-sha'],
    ],
  ])('refuses %s as missing provenance', (_name, provenance, missing) => {
    const error = thrown(() => classifyGuideSource({ groups: [], provenance }, GUIDE_PATH));
    expect(error.code).toBe('missing-provenance');
    expect(error.message).toContain(GUIDE_PATH);
    expect(error.message).toContain('regenerate');
    for (const name of missing) expect(error.message).toContain(name);
  });

  it.each<[string, GuideProvenance]>([
    [
      'a remote SHA that is not lowercase hex',
      { remoteUrl: 'u', remoteForge: 'github', remoteBaseSha: 'main', remoteHeadSha: HEAD },
    ],
    [
      'an uppercase remote SHA',
      { remoteUrl: 'u', remoteForge: 'gitlab', remoteBaseSha: BASE, remoteHeadSha: 'B'.repeat(40) },
    ],
    ['head-sha with a fingerprint', { baseSha: BASE, headSha: HEAD, diffFingerprint: FINGERPRINT }],
    [
      'remote and local SHAs together',
      {
        remoteUrl: 'u',
        remoteForge: 'github',
        remoteBaseSha: BASE,
        remoteHeadSha: HEAD,
        baseSha: BASE,
      },
    ],
  ])('refuses %s as invalid provenance', (_name, provenance) => {
    const error = thrown(() => classifyGuideSource(guideWith(provenance), GUIDE_PATH));
    expect(error.code).toBe('invalid-provenance');
    expect(error.message).toContain(GUIDE_PATH);
  });

  it.each([
    'main -- src/',
    'HEAD~1 src/a.ts HEAD',
    '-R main..b',
    '--relative',
    'a..b c',
    "'unterminated",
  ])('refuses the label %j', label => {
    const error = thrown(() =>
      classifyGuideSource(
        guideWith({ baseSha: BASE, headSha: HEAD, gitDiffArgs: label }),
        GUIDE_PATH
      )
    );
    expect(error.code).toBe('unsupported-label');
    expect(error.message).toContain(GUIDE_PATH);
    expect(error.message).not.toContain('\n');
  });

  it.each(['main..feature', 'main...feature', 'v1 v2', '--cached', '--staged HEAD', 'HEAD'])(
    'accepts the label %j',
    label => {
      expect(
        classifyGuideSource(
          guideWith({ baseSha: BASE, headSha: HEAD, gitDiffArgs: label }),
          GUIDE_PATH
        ).kind
      ).toBe('local-committed');
    }
  );
});
