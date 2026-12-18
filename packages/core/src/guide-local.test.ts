// Guide-pinned local loading against real repositories: the repository choice, the SHA checks,
// the git-only fingerprint and head-sha content are the behavior under test.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHash } from 'crypto';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createDefaultConfig } from '../../config/src/index';
import { defaultGitRunner } from './command-runner';
import type { ForgeCommandRunner } from './forge-provider';
import { isCommandCancelled } from './forge-provider';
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
import { gitSync } from './test-support/git-env';
import type { ReviewGuide } from './types';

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

function committed(repository?: string) {
  return { kind: 'local-committed', baseSha: base, headSha: head, repository } as const;
}

function uncommitted(diffArgs: string[], fingerprint: string): LocalGuideSource {
  return { kind: 'local-uncommitted', baseSha: base, fingerprint, diffArgs };
}

const GUIDE: ReviewGuide = {
  overview: 'Pinned walkthrough.',
  groups: [
    {
      name: 'Core',
      rationale: 'The edited file.',
      slices: [{ path: 'a.txt', description: 'Edits a.', notes: [] }],
    },
  ],
};

function request(source: LocalGuideSource) {
  return { guide: GUIDE, guidePath: GUIDE_PATH, source };
}

/** The fingerprinted tracked diff, run here through git directly as an independent oracle. */
function trackedDiffText(args: string[]): string {
  const flags = '--no-color --no-ext-diff --no-textconv --binary --full-index --no-renames';
  const format = '--diff-algorithm=myers -U3 --src-prefix=a/ --dst-prefix=b/';
  return gitSync(
    ['-c', 'core.quotePath=true', 'diff', ...`${flags} ${format}`.split(' '), ...args],
    { cwd: repo }
  );
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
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
  it.each<[string, () => { source: LocalGuideSource; cwd: string }, string]>([
    ['the cwd repository first', () => ({ source: committed(other), cwd: join(repo, 'sub') }), ''],
    ['the hint when cwd is not a repo', () => ({ source: committed(repo), cwd: outside }), ''],
    [
      'the hint when the cwd repo lacks the commits',
      () => ({ source: committed(join(repo, 'sub')), cwd: other }),
      '',
    ],
    [
      'only base-sha for an uncommitted guide',
      () => ({ source: uncommitted([base], 'c'.repeat(64)), cwd: repo }),
      '',
    ],
    [
      'a missing head-sha',
      () => ({ source: { ...committed(), headSha: MISSING_SHA }, cwd: repo }),
      'commits-not-found',
    ],
    ['no repo and no hint', () => ({ source: committed(), cwd: outside }), 'commits-not-found'],
    [
      'a hint that is not a repo',
      () => ({ source: committed(outside), cwd: other }),
      'commits-not-found',
    ],
    [
      'a hint that does not exist',
      () => ({ source: committed(join(tmp, 'gone')), cwd: outside }),
      'commits-not-found',
    ],
    [
      'a hint repo that lacks the commits',
      () => ({ source: { ...committed(other), baseSha: MISSING_SHA }, cwd: repo }),
      'commits-not-found',
    ],
    [
      'an option-shaped SHA, before running git',
      () => ({ source: { ...committed(), headSha: '--output=x' }, cwd: repo }),
      'invalid-provenance',
    ],
  ])('resolves %s', async (_label, setup, code) => {
    const { source, cwd } = setup();
    let gitRuns = 0;
    const runner: ForgeCommandRunner = (...args) => (gitRuns++, defaultGitRunner(...args));
    const result = resolveGuideRepository(source, cwd, { guidePath: GUIDE_PATH, runner });
    if (code === '') return expect(result).resolves.toBe(repo);
    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GuideModeError);
    expect(error).toMatchObject({ code, guidePath: GUIDE_PATH });
    if (code === 'invalid-provenance') expect(gitRuns).toBe(0);
    else
      expect(String(error)).toContain(
        'guide commits not found in this repository; wrong repository, or fetch them first'
      );
  });
});

describe('computeDiffFingerprint', () => {
  it('is the sha256 hex of the UTF-8 text', () => {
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
    expect(loaded.guide.groups).toEqual([
      {
        name: 'Core',
        rationale: 'The edited file.',
        implicit: false,
        slices: [{ path: 'a.txt', description: 'Edits a.', notes: [] }],
      },
      { name: 'Everything else', implicit: true, slices: [{ path: 'b.txt', notes: [] }] },
    ]);
    expect(loaded.guide.overview).toBe('Pinned walkthrough.');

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
});

describe('loadGuidedLocalReview: uncommitted guides', () => {
  it('fingerprints the staged diff without untracked files, and warns once it changes', async () => {
    write(repo, 'a.txt', 'staged\n');
    git(repo, 'add', 'a.txt');
    const args = ['--staged', base];
    const guided = request(uncommitted(args, sha256(trackedDiffText(args))));
    const log: string[] = [];
    const load = () =>
      loadGuidedLocalReview(guided, createDefaultConfig(), repo, message => log.push(message));

    const loaded = await load();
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

    write(repo, 'a.txt', 'staged again\n');
    git(repo, 'add', 'a.txt');
    const changed = await load();
    expect(changed.payload.diagnostics).toEqual([GUIDE_WORKING_TREE_CHANGED]);
    expect(log).toContain(`Diff diagnostic: ${GUIDE_WORKING_TREE_CHANGED}`);
    expect(changed.guide.groups[0]).toMatchObject({ name: 'Core', implicit: false });
  });

  it('fingerprints the tracked diff then untracked blob lines, whatever the config', async () => {
    const args = [base];
    const blob = git(repo, 'hash-object', '--', 'untracked.txt');
    const fingerprint = sha256(`${trackedDiffText(args)}${blob} untracked.txt\n`);
    const config = { ...createDefaultConfig(), showUntracked: false, ignore: ['*.txt'] };

    const loaded = await loadGuidedLocalReview(
      request(uncommitted(args, fingerprint)),
      config,
      repo,
      silent
    );

    expect(loaded.payload.diagnostics).toBeUndefined();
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
      const error = await loadGuidedLocalReview(
        request(source),
        createDefaultConfig(),
        repo,
        silent,
        {
          signal: controller.signal,
          runner,
        }
      ).catch((caught: unknown) => caught);
      expect(isCommandCancelled(error), `${source.kind}: ${String(error)}`).toBe(true);
    }
  });
});
