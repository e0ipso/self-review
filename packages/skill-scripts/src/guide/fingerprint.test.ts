import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { gitSync } from '../../../core/src/test-support/git-env';
import { classifyGuideSource } from '../../../core/src/guide-mode';
import type { LocalGuideSource } from '../../../core/src/guide-local';
import { GUIDE_WORKING_TREE_CHANGED, loadGuidedLocalReview } from '../../../core/src/guide-local';
import { createDefaultConfig } from '../../../config/src/index';
import { fingerprintUncommittedDiff, FingerprintError } from './fingerprint';

const scratch: string[] = [];

afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix: string): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), prefix)));
  scratch.push(dir);
  return dir;
}

function git(repo: string, ...args: string[]): string {
  return gitSync(args, { cwd: repo }).replace(/\n$/, '');
}

function write(repo: string, file: string, content: string): void {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

/** One commit with two files; the working tree is clean. */
function makeRepo(): string {
  const repo = tempDir('skill-scripts-guide-');
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'user.name', 'Test');
  git(repo, 'config', 'user.email', 'test@example.com');
  git(repo, 'config', 'commit.gpgsign', 'false');
  write(repo, 'a.txt', 'a1\n');
  write(repo, 'src/b.ts', 'export const b = 1;\n');
  git(repo, 'add', '--all');
  git(repo, 'commit', '-q', '-m', 'c1');
  return repo;
}

const quiet = () => {};

/**
 * What a host computes when it opens a guide with this provenance: the guide and output paths are
 * excluded, as desktop and serve exclude them.
 */
async function hostDiagnostics(
  repo: string,
  label: string,
  baseSha: string,
  fingerprint: string,
  guidePath: string,
  outputPath: string
): Promise<string[]> {
  const guide = {
    groups: [],
    provenance: { gitDiffArgs: label, repository: repo, baseSha, diffFingerprint: fingerprint },
  };
  const source = classifyGuideSource(guide, guidePath) as LocalGuideSource;
  const loaded = await loadGuidedLocalReview(
    { guide, guidePath, source },
    createDefaultConfig(),
    repo,
    quiet,
    { fingerprintExclusions: [guidePath, outputPath] }
  );
  return loaded.payload.diagnostics ?? [];
}

describe('fingerprintUncommittedDiff', () => {
  let repo: string;
  let home: string;

  beforeEach(() => {
    repo = makeRepo();
    home = tempDir('skill-scripts-home-');
  });

  it('matches what a host computes for working-tree changes, with untracked files', async () => {
    write(repo, 'a.txt', 'a2\n');
    write(repo, 'new.txt', 'brand new\n');
    // Left over from an earlier run; the skill rewrites both.
    write(repo, 'review.guide.xml', '<old-guide/>\n');
    write(repo, 'review.xml', '<old-review/>\n');
    const guidePath = path.join(repo, 'review.guide.xml');
    const outputPath = path.join(repo, 'review.xml');

    const result = await fingerprintUncommittedDiff({
      cwd: repo,
      flags: [],
      guidePath,
      homeDir: home,
      log: quiet,
    });

    expect(result.baseSha).toBe(git(repo, 'rev-parse', 'HEAD'));
    expect(result.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(result.outputPath).toBe(outputPath);
    // The skill writes the guide and the reviewer saves the review after the fingerprint.
    write(repo, 'review.guide.xml', '<guide/>\n');
    write(repo, 'review.xml', '<review/>\n');
    expect(
      await hostDiagnostics(repo, '', result.baseSha, result.fingerprint, guidePath, outputPath)
    ).toEqual([]);

    write(repo, 'a.txt', 'a3\n');
    expect(
      await hostDiagnostics(repo, '', result.baseSha, result.fingerprint, guidePath, outputPath)
    ).toEqual([GUIDE_WORKING_TREE_CHANGED]);
  });

  it('matches what a host computes for staged changes', async () => {
    write(repo, 'src/b.ts', 'export const b = 2;\n');
    git(repo, 'add', 'src/b.ts');
    write(repo, 'a.txt', 'unstaged, not part of the diff\n');
    const guidePath = path.join(repo, 'out', 'step.guide.xml');
    const outputPath = path.join(repo, 'out', 'step.xml');

    const result = await fingerprintUncommittedDiff({
      cwd: repo,
      flags: ['--staged'],
      guidePath,
      outputPath: 'out/step.xml',
      homeDir: home,
      log: quiet,
    });

    expect(result.diffArgs).toEqual(['--staged', result.baseSha]);
    expect(result.outputPath).toBe(outputPath);
    expect(
      await hostDiagnostics(
        repo,
        '--staged',
        result.baseSha,
        result.fingerprint,
        guidePath,
        outputPath
      )
    ).toEqual([]);

    write(repo, 'a.txt', 'still unstaged\n');
    expect(
      await hostDiagnostics(
        repo,
        '--staged',
        result.baseSha,
        result.fingerprint,
        guidePath,
        outputPath
      )
    ).toEqual([]);
  });

  it('pins the base to a named revision', async () => {
    write(repo, 'a.txt', 'a2\n');
    git(repo, 'commit', '-q', '-am', 'c2');
    write(repo, 'a.txt', 'a3\n');

    const result = await fingerprintUncommittedDiff({
      cwd: repo,
      flags: [],
      revision: 'HEAD~1',
      guidePath: path.join(repo, 'review.guide.xml'),
      homeDir: home,
      log: quiet,
    });

    expect(result.baseSha).toBe(git(repo, 'rev-parse', 'HEAD~1'));
    expect(
      await hostDiagnostics(
        repo,
        'HEAD~1',
        result.baseSha,
        result.fingerprint,
        path.join(repo, 'review.guide.xml'),
        path.join(repo, 'review.xml')
      )
    ).toEqual([]);
  });

  it('uses the output-file from the project configuration', async () => {
    write(repo, '.self-review.yaml', 'output-file: reviews/mine.xml\n');

    const result = await fingerprintUncommittedDiff({
      cwd: repo,
      flags: [],
      guidePath: path.join(repo, 'reviews', 'mine.guide.xml'),
      homeDir: home,
      log: quiet,
    });

    expect(result.outputPath).toBe(path.join(repo, 'reviews', 'mine.xml'));
  });

  it('refuses an option-shaped revision and a commit that does not exist', async () => {
    const request = { cwd: repo, flags: [], guidePath: 'g.xml', homeDir: home, log: quiet };

    await expect(
      fingerprintUncommittedDiff({ ...request, revision: '--output=x' })
    ).rejects.toBeInstanceOf(FingerprintError);
    await expect(
      fingerprintUncommittedDiff({ ...request, revision: 'no-such-branch' })
    ).rejects.toThrow(/no-such-branch/);
  });
});
