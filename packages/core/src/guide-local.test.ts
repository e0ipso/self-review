// Guide-pinned local loading against real repositories: the repository choice, the SHA checks,
// the fingerprint over the loader's own text and head-sha content are the behavior under test.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHash } from 'crypto';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createDefaultConfig } from '../../config/src/index';
import { defaultGitRunner } from './command-runner';
import type { ForgeCommandRunner } from './forge-provider';
import { isCommandCancelled } from './forge-provider';
import { PARSER_COMPATIBLE_GIT_CONFIG, withParserCompatibleDiffArgs } from './git';
import { GuideModeError } from './guide-mode';
import {
  computeDiffFingerprint,
  GUIDE_WORKING_TREE_CHANGED,
  loadFingerprintedLocalReview,
  loadGuidedLocalReview,
  resolveGuideRepository,
} from './guide-local';
import type { LocalGuideSource } from './guide-local';
import { commitDiffData, commitLoadedReview, createReviewSession } from './review-session';
import { readReviewedContent } from './snapshot-reader';
import { generateSyntheticDiffs } from './synthetic-diff';
import { gitSync } from './test-support/git-env';
import type { GuideProvenance, ReviewGuide } from './types';

const GUIDE_PATH = '/guides/review.guide.xml';
const MISSING_SHA = 'f'.repeat(40);

let tmp: string;
let repo: string;
let other: string;
let outside: string;
let base: string;
let head: string;

function git(cwd: string, ...args: string[]): string {
  return gitSync(args, { cwd }).trim();
}

function write(dir: string, name: string, content: string): void {
  writeFileSync(join(dir, name), content);
}

function initRepo(dir: string): void {
  mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'Test');
  git(dir, 'config', 'commit.gpgsign', 'false');
}

beforeEach(() => {
  tmp = realpathSync(mkdtempSync(join(tmpdir(), 'sr-guide-local-')));
  repo = join(tmp, 'repo');
  initRepo(repo);
  write(repo, 'a.txt', 'one\n');
  write(repo, 'keep.txt', 'same\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'base');
  base = git(repo, 'rev-parse', 'HEAD');
  write(repo, 'a.txt', 'two\n');
  write(repo, 'b.txt', 'added at head\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'head');
  head = git(repo, 'rev-parse', 'HEAD');
  // After the pinned head: a later commit, then a dirty tree with an untracked file.
  write(repo, 'a.txt', 'three\n');
  write(repo, 'c.txt', 'after head\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'later');
  write(repo, 'a.txt', 'dirty\n');
  write(repo, 'untracked.txt', 'never committed\n');
  mkdirSync(join(repo, 'sub'));

  other = join(tmp, 'other');
  initRepo(other);
  write(other, 'x.txt', 'unrelated\n');
  git(other, 'add', '-A');
  git(other, 'commit', '-qm', 'unrelated');

  outside = join(tmp, 'outside');
  mkdirSync(outside);
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

type CommittedSource = Extract<LocalGuideSource, { kind: 'local-committed' }>;

function committed(repository?: string): CommittedSource {
  return {
    kind: 'local-committed',
    baseSha: base,
    headSha: head,
    ...(repository ? { repository } : {}),
  };
}

function uncommitted(
  diffArgs: string[],
  fingerprint: string,
  repository?: string
): LocalGuideSource {
  return {
    kind: 'local-uncommitted',
    baseSha: base,
    fingerprint,
    diffArgs,
    ...(repository ? { repository } : {}),
  };
}

function guideWith(provenance: GuideProvenance): ReviewGuide {
  return {
    overview: 'Pinned walkthrough.',
    groups: [
      {
        name: 'Core',
        rationale: 'The edited file.',
        slices: [{ path: 'a.txt', description: 'Edits a.', notes: [] }],
      },
    ],
    provenance,
  };
}

function request(source: LocalGuideSource) {
  const provenance: GuideProvenance =
    source.kind === 'local-committed'
      ? { baseSha: source.baseSha, headSha: source.headSha, repository: source.repository }
      : {
          baseSha: source.baseSha,
          diffFingerprint: source.fingerprint,
          repository: source.repository,
        };
  return { guide: guideWith(provenance), guidePath: GUIDE_PATH, source };
}

/** The tracked text the loader parses, run here through git directly as an independent oracle. */
function trackedDiffText(args: string[]): string {
  return gitSync([...PARSER_COMPATIBLE_GIT_CONFIG, 'diff', ...withParserCompatibleDiffArgs(args)], {
    cwd: repo,
  });
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (caught: unknown) => caught
  );
}

/** Aborts `controller` the first time git runs `subcommand`, then runs git for real. */
function abortingRunner(controller: AbortController, subcommand: string): ForgeCommandRunner {
  return (command, args, options) => {
    if (args.includes(subcommand)) controller.abort(new Error('session replaced'));
    return defaultGitRunner(command, args, options);
  };
}

const silent = () => {};

describe('resolveGuideRepository', () => {
  it('uses the cwd repository root when it holds every pinned commit', async () => {
    await expect(
      resolveGuideRepository(committed(other), join(repo, 'sub'), { guidePath: GUIDE_PATH })
    ).resolves.toBe(repo);
  });

  it('falls back to the repository hint when cwd is not a repository', async () => {
    await expect(
      resolveGuideRepository(committed(repo), outside, { guidePath: GUIDE_PATH })
    ).resolves.toBe(repo);
  });

  it('falls back to the repository hint when the cwd repository lacks the commits', async () => {
    await expect(
      resolveGuideRepository(committed(join(repo, 'sub')), other, { guidePath: GUIDE_PATH })
    ).resolves.toBe(repo);
  });

  it('checks only base-sha for an uncommitted guide', async () => {
    await expect(
      resolveGuideRepository(uncommitted([base], 'c'.repeat(64)), repo, { guidePath: GUIDE_PATH })
    ).resolves.toBe(repo);
  });

  it.each<[string, () => { source: LocalGuideSource; cwd: string }]>([
    ['a missing head-sha', () => ({ source: { ...committed(), headSha: MISSING_SHA }, cwd: repo })],
    ['no repository at cwd and no hint', () => ({ source: committed(), cwd: outside })],
    ['a hint that is not a repository', () => ({ source: committed(outside), cwd: other })],
    ['a hint that does not exist', () => ({ source: committed(join(tmp, 'gone')), cwd: outside })],
    [
      'a hint repository that lacks the commits',
      () => ({ source: { ...committed(other), baseSha: MISSING_SHA }, cwd: repo }),
    ],
  ])('refuses %s', async (_label, setup) => {
    const { source, cwd } = setup();
    const error = await rejection(resolveGuideRepository(source, cwd, { guidePath: GUIDE_PATH }));
    expect(error).toBeInstanceOf(GuideModeError);
    expect(error).toMatchObject({ code: 'commits-not-found', guidePath: GUIDE_PATH });
    expect((error as Error).message).toContain(
      'guide commits not found in this repository; wrong repository, or fetch them first'
    );
  });

  it('refuses a SHA that is not a full hex object name before running git', async () => {
    const runner: ForgeCommandRunner = async () => {
      throw new Error('git must not run');
    };
    const error = await rejection(
      resolveGuideRepository({ ...committed(), headSha: '--output=x' }, repo, {
        guidePath: GUIDE_PATH,
        runner,
      })
    );
    expect(error).toMatchObject({ code: 'invalid-provenance' });
  });

  it('propagates cancellation instead of reporting missing commits', async () => {
    const aborted = await rejection(
      resolveGuideRepository(committed(), repo, {
        guidePath: GUIDE_PATH,
        signal: AbortSignal.abort(),
      })
    );
    expect(isCommandCancelled(aborted)).toBe(true);

    const controller = new AbortController();
    const during = await rejection(
      resolveGuideRepository(committed(), repo, {
        guidePath: GUIDE_PATH,
        signal: controller.signal,
        runner: abortingRunner(controller, 'cat-file'),
      })
    );
    expect(isCommandCancelled(during)).toBe(true);
  });
});

describe('computeDiffFingerprint', () => {
  it('is the sha256 hex of the UTF-8 text', () => {
    expect(computeDiffFingerprint('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
    expect(computeDiffFingerprint('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(computeDiffFingerprint('café')).toBe(sha256('café'));
  });
});

describe('loadGuidedLocalReview: committed guides', () => {
  it('loads exactly git diff <base> <head> and serves head-sha content', async () => {
    const loaded = await loadGuidedLocalReview(
      request(committed()),
      createDefaultConfig(),
      join(repo, 'sub'),
      silent
    );

    const expectedPaths = git(repo, 'diff', '--name-only', base, head).split('\n').sort();
    expect(expectedPaths).toEqual(['a.txt', 'b.txt']);
    expect(loaded.payload.files.map(file => file.newPath || file.oldPath).sort()).toEqual(
      expectedPaths
    );
    expect(loaded.payload.diagnostics).toBeUndefined();
    expect(loaded.repository).toBe(repo);
    expect(loaded.gitDiffArgs).toEqual([base, head]);
    expect(loaded.payload.source).toMatchObject({ type: 'git', repository: repo });

    const session = createReviewSession();
    if (loaded.loadedReview) commitLoadedReview(session, loaded.payload, loaded.loadedReview);
    else commitDiffData(session, loaded.payload, loaded.identity);
    expect(await readReviewedContent(session, 'a.txt', 'new')).toEqual({
      ok: true,
      content: Buffer.from('two\n'),
    });
    expect(await readReviewedContent(session, 'a.txt', 'old')).toEqual({
      ok: true,
      content: Buffer.from('one\n'),
    });
    expect(await readReviewedContent(session, 'untracked.txt', 'new')).toMatchObject({
      ok: false,
      reason: 'not-reviewed',
    });
  });

  it('reconciles the validated guide against the loaded files', async () => {
    const loaded = await loadGuidedLocalReview(
      request(committed()),
      createDefaultConfig(),
      repo,
      silent
    );
    expect(loaded.guide).toEqual({
      overview: 'Pinned walkthrough.',
      groups: [
        {
          name: 'Core',
          rationale: 'The edited file.',
          implicit: false,
          slices: [{ path: 'a.txt', description: 'Edits a.', notes: [] }],
        },
        { name: 'Everything else', implicit: true, slices: [{ path: 'b.txt', notes: [] }] },
      ],
    });
  });

  it('loads from the repository hint when launched outside any repository', async () => {
    const loaded = await loadGuidedLocalReview(
      request(committed(repo)),
      createDefaultConfig(),
      outside,
      silent
    );
    expect(loaded.repository).toBe(repo);
    expect(loaded.payload.files.map(file => file.newPath).sort()).toEqual(['a.txt', 'b.txt']);
  });

  it('refuses a guide whose commits are missing before loading anything', async () => {
    const error = await rejection(
      loadGuidedLocalReview(
        request({ ...committed(), headSha: MISSING_SHA }),
        createDefaultConfig(),
        repo,
        silent
      )
    );
    expect(error).toMatchObject({ name: 'GuideModeError', code: 'commits-not-found' });
  });
});

describe('loadGuidedLocalReview: uncommitted guides', () => {
  it('fingerprints the staged diff without untracked files when show-untracked is off', async () => {
    write(repo, 'a.txt', 'staged\n');
    git(repo, 'add', 'a.txt');
    const args = ['--staged', base];
    const fingerprint = sha256(trackedDiffText(args));
    const log: string[] = [];

    const loaded = await loadGuidedLocalReview(
      request(uncommitted(args, fingerprint)),
      createDefaultConfig(),
      repo,
      message => log.push(message)
    );

    expect(loaded.config.showUntracked).toBe(false);
    expect(loaded.gitDiffArgs).toEqual(args);
    expect(loaded.payload.diagnostics).toBeUndefined();
    expect(log.join('\n')).not.toContain(GUIDE_WORKING_TREE_CHANGED);
    // Untracked files are still preloaded for the toolbar toggle; only the fingerprint skips them.
    expect(loaded.payload.files.map(file => file.newPath).sort()).toEqual([
      'a.txt',
      'b.txt',
      'c.txt',
      'untracked.txt',
    ]);
  });

  it('fingerprints the tracked text then the synthetic untracked patch when show-untracked is on', async () => {
    const args = [base];
    const untracked = generateSyntheticDiffs(['untracked.txt'], repo, { followSymlinks: false });
    const fingerprint = sha256(trackedDiffText(args) + untracked.diff);

    const loaded = await loadGuidedLocalReview(
      request(uncommitted(args, fingerprint)),
      createDefaultConfig(),
      repo,
      silent
    );

    expect(loaded.config.showUntracked).toBe(true);
    expect(loaded.payload.diagnostics).toBeUndefined();
  });

  it('warns, and still loads, when the working tree changed since the guide was written', async () => {
    write(repo, 'a.txt', 'staged\n');
    git(repo, 'add', 'a.txt');
    const args = ['--staged', base];
    const fingerprint = sha256(trackedDiffText(args));
    write(repo, 'a.txt', 'staged again\n');
    git(repo, 'add', 'a.txt');
    const log: string[] = [];

    const loaded = await loadGuidedLocalReview(
      request(uncommitted(args, fingerprint)),
      createDefaultConfig(),
      repo,
      message => log.push(message)
    );

    expect(loaded.payload.diagnostics).toEqual([GUIDE_WORKING_TREE_CHANGED]);
    expect(log).toContain(`Diff diagnostic: ${GUIDE_WORKING_TREE_CHANGED}`);
    expect(loaded.payload.files.map(file => file.newPath)).toContain('a.txt');
    expect(loaded.guide.groups[0]).toMatchObject({ name: 'Core', implicit: false });
  });

  it('leaves self-review files out of the fingerprint only, however a host spells them', async () => {
    const args = [base];
    // The skill fingerprints before it writes the guide; the output and resume come later.
    const { fingerprint } = await loadFingerprintedLocalReview(
      args,
      createDefaultConfig(),
      repo,
      silent
    );
    write(repo, 'review.guide.xml', '<guide/>\n');
    write(repo, 'review.xml', '<review/>\n');
    write(repo, 'resume.xml', '<review/>\n');
    symlinkSync(repo, join(tmp, 'link'));
    const guidePath = join(tmp, 'link', 'review.guide.xml');
    const guided = { ...request(uncommitted(args, fingerprint!)), guidePath };
    const exclusions = [guidePath, `${repo}/sub/../review.xml`, join(repo, 'resume.xml')];

    const excluded = await loadGuidedLocalReview(guided, createDefaultConfig(), repo, silent, {
      fingerprintExclusions: exclusions,
    });
    expect(excluded.payload.diagnostics).toBeUndefined();
    expect(excluded.payload.files.map(file => file.newPath)).toEqual(
      expect.arrayContaining(['review.guide.xml', 'review.xml', 'resume.xml', 'untracked.txt'])
    );

    const included = await loadGuidedLocalReview(guided, createDefaultConfig(), repo, silent);
    expect(included.payload.diagnostics).toEqual([GUIDE_WORKING_TREE_CHANGED]);

    // Exclusions never hide a real change to another untracked file.
    write(repo, 'untracked.txt', 'edited\n');
    const edited = await loadGuidedLocalReview(guided, createDefaultConfig(), repo, silent, {
      fingerprintExclusions: exclusions,
    });
    expect(edited.payload.diagnostics).toEqual([GUIDE_WORKING_TREE_CHANGED]);
  });

  it('gives the skill helper the same fingerprint startup compares', async () => {
    write(repo, 'a.txt', 'staged\n');
    git(repo, 'add', 'a.txt');
    const args = ['--staged', base];
    const { fingerprint, config } = await loadFingerprintedLocalReview(
      args,
      createDefaultConfig(),
      repo,
      silent
    );
    expect(config.showUntracked).toBe(false);
    expect(fingerprint).toBe(sha256(trackedDiffText(args)));

    const loaded = await loadGuidedLocalReview(
      request(uncommitted(args, fingerprint!)),
      createDefaultConfig(),
      repo,
      silent
    );
    expect(loaded.payload.diagnostics).toBeUndefined();
  });
});

describe('loadGuidedLocalReview: cancellation', () => {
  it.each<[string, (controller: AbortController) => ForgeCommandRunner | undefined]>([
    [
      'before it starts',
      controller => {
        controller.abort(new Error('closed'));
        return undefined;
      },
    ],
    ['while checking commits', controller => abortingRunner(controller, 'cat-file')],
    ['while running git diff', controller => abortingRunner(controller, 'diff')],
  ])('propagates cancellation %s', async (_label, arrange) => {
    const sources: LocalGuideSource[] = [committed(), uncommitted([base], 'c'.repeat(64))];
    for (const source of sources) {
      const controller = new AbortController();
      const runner = arrange(controller);
      const error = await rejection(
        loadGuidedLocalReview(request(source), createDefaultConfig(), repo, silent, {
          signal: controller.signal,
          ...(runner ? { runner } : {}),
        })
      );
      expect(isCommandCancelled(error), `${source.kind}: ${String(error)}`).toBe(true);
    }
  });
});
