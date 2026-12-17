// The guide skill computes an uncommitted guide's fingerprint with the shell block in its
// SKILL.md. This runs that exact text in real repositories and compares it with core.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { createDefaultConfig } from '../../config/src/index';
import {
  computeGuideFingerprint,
  GUIDE_WORKING_TREE_CHANGED,
  loadGuidedLocalReview,
} from './guide-local';
import { gitSync, withoutGitRepoEnv } from './test-support/git-env';

const SKILL_MD = resolve(__dirname, '../../../.agents/skills/self-review-guide/SKILL.md');
const BLOCK = /<!-- guide-fingerprint -->\n```sh\n(.*)\n([\s\S]*?)\n```/;

let repo: string;
let base: string;

function git(...args: string[]): string {
  return gitSync(args, { cwd: repo }).trim();
}

/** The SKILL.md block with its first line's variables set; prints base-sha and the fingerprint. */
function runSkillBlock(flags: '' | '--staged' | '--cached', guide: string) {
  const match = BLOCK.exec(readFileSync(SKILL_MD, 'utf-8'));
  if (!match) throw new Error('SKILL.md has no guide-fingerprint block');
  expect(match[1]).toBe('rev=HEAD flags= guide=review.guide.xml output=review.xml');
  const script = `rev=HEAD flags=${flags} guide='${guide}' output=review.xml\n${match[2]}`;
  const stdout = execFileSync('bash', ['-c', script], {
    cwd: repo,
    encoding: 'utf-8',
    env: withoutGitRepoEnv(),
  });
  const [, baseSha, fingerprint] = /^base-sha (\S+)\ndiff-fingerprint ([0-9a-f]{64})\n$/.exec(
    stdout
  )!;
  return { baseSha, fingerprint };
}

const exclusions = () => [join(repo, 'my guide.xml'), join(repo, 'review.xml')];

beforeEach(() => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), 'sr-guide-fingerprint-')));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'commit.gpgsign', 'false');
  writeFileSync(join(repo, 'a.txt'), 'one\n');
  writeFileSync(join(repo, 'bin.dat'), Buffer.from([0, 1, 2, 0xff]));
  git('add', '-A');
  git('commit', '-qm', 'base');
  base = git('rev-parse', 'HEAD');
  writeFileSync(join(repo, 'a.txt'), 'two\n');
  writeFileSync(join(repo, 'bin.dat'), Buffer.from([0, 0xfe, 0xff]));
  writeFileSync(join(repo, 'new café.txt'), 'untracked\n');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('SKILL.md guide-fingerprint block', () => {
  it('matches core for the working tree with untracked files', async () => {
    const skill = runSkillBlock('', 'my guide.xml');
    expect(skill.baseSha).toBe(base);
    expect(skill.fingerprint).toBe(await computeGuideFingerprint([base], repo, exclusions()));
  });

  it('matches core with the guide file excluded', async () => {
    const before = runSkillBlock('', 'my guide.xml').fingerprint;
    writeFileSync(join(repo, 'my guide.xml'), '<guide/>\n');
    writeFileSync(join(repo, 'review.xml'), '<review/>\n');
    const skill = runSkillBlock('', 'my guide.xml');
    expect(skill.fingerprint).toBe(before);
    expect(skill.fingerprint).toBe(await computeGuideFingerprint([base], repo, exclusions()));
    expect(skill.fingerprint).not.toBe(await computeGuideFingerprint([base], repo, []));
  });

  it('matches core for the index without untracked files', async () => {
    git('add', 'a.txt');
    const skill = runSkillBlock('--staged', 'my guide.xml');
    const core = await computeGuideFingerprint(['--staged', base], repo, []);
    expect(skill.fingerprint).toBe(core);
    writeFileSync(join(repo, 'other.txt'), 'untracked\n');
    expect(runSkillBlock('--staged', 'my guide.xml').fingerprint).toBe(core);
  });

  it('stops matching after a later edit, and the guide load warns', async () => {
    const { fingerprint } = runSkillBlock('', 'my guide.xml');
    const load = () =>
      loadGuidedLocalReview(
        {
          guide: { overview: 'Guide.', groups: [], provenance: { baseSha: base } },
          guidePath: join(repo, 'my guide.xml'),
          source: { kind: 'local-uncommitted', baseSha: base, fingerprint, diffArgs: [base] },
        },
        createDefaultConfig(),
        repo,
        () => {},
        { fingerprintExclusions: exclusions() }
      );
    expect((await load()).payload.diagnostics).toBeUndefined();

    writeFileSync(join(repo, 'new café.txt'), 'edited\n');
    expect(runSkillBlock('', 'my guide.xml').fingerprint).not.toBe(fingerprint);
    expect((await load()).payload.diagnostics).toEqual([GUIDE_WORKING_TREE_CHANGED]);
  });
});
