// packages/core/src/guide-local.ts
// Guide mode for local guides: find the repository that holds the pinned commits, load exactly
// the pinned diff through the ordinary local loader, and check an uncommitted guide's fingerprint.

import { createHash } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { CommandOutputLimitError, runBufferedCommand } from './command-runner';
import { isolatedReporter } from './effect-diagnostics';
import { executeGit, GitCommandError, stripTrailingNewline } from './git';
import type { GitExecutionOptions } from './git';
import { GuideModeError, requireCommitSha } from './guide-mode';
import type { GuideSource } from './guide-mode';
import { guidePayloadForFiles } from './guide-parser';
import { MAX_GIT_DIFF_OUTPUT_BYTES } from './input-budgets';
import { checkLoadingCancelled } from './local-loading-lifetime';
import { applyStagedUntrackedDefault } from './staged-untracked';
import { loadLocalReview } from './startup';
import type { LoadedLocalReview, LocalReviewDependencies, LocalReviewLoadOptions } from './startup';
import type { AppConfig, GuideLoadPayload, ReviewGuide } from './types';

export type LocalGuideSource = Extract<
  GuideSource,
  { kind: 'local-committed' | 'local-uncommitted' }
>;

export const GUIDE_WORKING_TREE_CHANGED = 'Working tree changed since the guide was written.';

/**
 * The root of the repository that holds every commit the guide pins: the one at `cwd` first, then
 * the guide's `repository` hint (resolved against `cwd`). Throws `commits-not-found` otherwise.
 */
export async function resolveGuideRepository(
  source: LocalGuideSource,
  cwd: string,
  options: GitExecutionOptions & { guidePath: string }
): Promise<string> {
  const { guidePath } = options;
  const required = { 'base-sha': source.baseSha };
  if (source.kind === 'local-committed') Object.assign(required, { 'head-sha': source.headSha });
  // Sources are plain data; never hand git an option-shaped revision.
  for (const [name, sha] of Object.entries(required)) requireCommitSha(guidePath, name, sha);

  const searched: string[] = [];
  const candidates =
    source.repository === undefined ? [cwd] : [cwd, resolve(cwd, source.repository)];
  for (const candidate of candidates) {
    checkLoadingCancelled(options.signal);
    const root = await repositoryRoot(candidate, options);
    if (root === null || searched.includes(root)) continue;
    searched.push(root);
    if (await holdsCommits(root, Object.values(required), options)) return root;
  }

  const needs = Object.entries(required)
    .map(entry => entry.join(' '))
    .join(', ');
  const where = searched.length > 0 ? `searched ${searched.join(', ')}` : 'no git repository found';
  throw new GuideModeError(
    'commits-not-found',
    guidePath,
    `Cannot load guide ${guidePath}: guide commits not found in this repository; wrong ` +
      `repository, or fetch them first (needs ${needs}; ${where}).`
  );
}

/** Null when git fails; other errors, such as cancellation, propagate. */
async function gitSucceeds(args: string[], cwd: string, options: GitExecutionOptions) {
  try {
    return await executeGit(args, cwd, options);
  } catch (error) {
    if (error instanceof GitCommandError) return null;
    throw error;
  }
}

async function repositoryRoot(dir: string, options: GitExecutionOptions): Promise<string | null> {
  // A missing cwd fails the spawn exactly like a missing git binary, so rule it out first.
  const isDirectory = await stat(dir).then(
    stats => stats.isDirectory(),
    () => false
  );
  checkLoadingCancelled(options.signal);
  if (!isDirectory) return null;
  const root = await gitSucceeds(['rev-parse', '--show-toplevel'], dir, options);
  return root === null ? null : stripTrailingNewline(root);
}

async function holdsCommits(root: string, shas: string[], options: GitExecutionOptions) {
  for (const sha of shas) {
    if ((await gitSucceeds(['cat-file', '-e', `${sha}^{commit}`], root, options)) === null) {
      return false;
    }
  }
  return true;
}

/** sha256 hex over `diff`; a string is hashed as UTF-8. */
export function computeDiffFingerprint(diff: string | Buffer): string {
  return createHash('sha256').update(diff).digest('hex');
}

export interface GuidedLoadOptions extends LocalReviewLoadOptions {
  /**
   * Absolute paths of self-review's own files (guide, output, resume document). An untracked file
   * at one of them is left out of the fingerprint; the review still shows it.
   */
  fingerprintExclusions?: readonly string[];
}

/** Loads a local git review and computes its {@link computeGuideFingerprint}. */
export async function loadFingerprintedLocalReview(
  gitDiffArgs: readonly string[],
  config: AppConfig,
  repository: string,
  log: (message: string) => void,
  options: GuidedLoadOptions = {},
  dependencies: LocalReviewDependencies = {}
): Promise<LoadedLocalReview & { config: AppConfig; fingerprint: string | null }> {
  const { fingerprintExclusions = [], ...loadOptions } = options;
  const effective = applyStagedUntrackedDefault(config, [...gitDiffArgs]);
  const loaded = await loadLocalReview(
    { mode: 'git' },
    gitDiffArgs,
    effective,
    repository,
    log,
    loadOptions,
    dependencies
  );
  const fingerprint = await computeGuideFingerprint(
    gitDiffArgs,
    repository,
    fingerprintExclusions,
    loadOptions
  );
  return { ...loaded, config: effective, fingerprint };
}

const FINGERPRINT_DIFF = [
  ...['-c', 'core.quotePath=true', 'diff', '--no-color', '--no-ext-diff', '--no-textconv'],
  ...['--binary', '--full-index', '--no-renames', '--diff-algorithm=myers', '-U3'],
  ...['--src-prefix=a/', '--dst-prefix=b/'],
];
const HASH_OBJECT_BATCH = 256;

/**
 * The uncommitted-guide fingerprint, which the `guide-fingerprint` block in the guide skill's
 * SKILL.md reproduces: sha256 hex of the raw `git diff <FINGERPRINT_DIFF> <diffArgs>` bytes, then,
 * unless `diffArgs` has `--staged`/`--cached`, one `<blob-sha> <path>\n` line per untracked path
 * not in `exclusions`. Configuration does not affect it. Null when git cannot produce it.
 */
export async function computeGuideFingerprint(
  diffArgs: readonly string[],
  repository: string,
  exclusions: readonly string[],
  options: GitExecutionOptions = {}
): Promise<string | null> {
  const git = (args: string[]) => gitBytes(args, repository, options);
  try {
    const parts = [await git([...FINGERPRINT_DIFF, ...diffArgs])];
    if (!diffArgs.some(arg => arg === '--staged' || arg === '--cached')) {
      const excluded = new Set(await Promise.all(exclusions.map(physicalPath)));
      const listed = await git(['ls-files', '--others', '--exclude-standard', '-z']);
      const paths: Buffer[] = [];
      for (let start = 0, end; (end = listed.indexOf(0, start)) !== -1; start = end + 1) {
        const path = listed.subarray(start, end);
        if (!excluded.has(join(repository, path.toString('utf-8')))) paths.push(path);
      }
      for (let i = 0; i < paths.length; i += HASH_OBJECT_BATCH) {
        const batch = paths.slice(i, i + HASH_OBJECT_BATCH);
        const names = batch.map(path => path.toString('utf-8'));
        const shas = (await git(['hash-object', '--', ...names])).toString('utf-8').split('\n');
        batch.forEach((path, j) => parts.push(Buffer.from(`${shas[j]} `), path, Buffer.from('\n')));
      }
    }
    return computeDiffFingerprint(Buffer.concat(parts));
  } catch (error) {
    // No comparable fingerprint (oversized diff, unhashable path): skip the check, not the load.
    if (error instanceof GitCommandError || error instanceof CommandOutputLimitError) return null;
    throw error;
  }
}

async function gitBytes(args: string[], cwd: string, options: GitExecutionOptions) {
  const result = await runBufferedCommand('git', args, {
    cwd,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
    maxOutputBytes: MAX_GIT_DIFF_OUTPUT_BYTES,
  });
  if (result.exitCode !== 0) {
    throw new GitCommandError(args, result.exitCode, result.stderr.toString('utf-8'));
  }
  return result.stdout;
}

/** Git reports untracked files under the physical repository root, so match them there. */
async function physicalPath(path: string): Promise<string> {
  const absolute = resolve(path);
  return realpath(dirname(absolute)).then(
    dir => join(dir, basename(absolute)),
    () => absolute
  );
}

export interface GuidedLocalReviewRequest {
  /** Already validated by `loadGuideDocument`; it is reconciled, never read again. */
  guide: ReviewGuide;
  guidePath: string;
  source: LocalGuideSource;
}

export interface LoadedGuidedLocalReview extends LoadedLocalReview {
  guide: GuideLoadPayload;
  /** Root of the repository that held the pinned commits; the diff ran there. */
  repository: string;
  gitDiffArgs: string[];
  /** The input configuration with the staged-mode untracked default applied. */
  config: AppConfig;
}

/**
 * Loads exactly the diff a local guide pins. A committed guide loads `<base-sha> <head-sha>`, so
 * content comes from the head commit. An uncommitted guide whose fingerprint no longer matches
 * still loads, with {@link GUIDE_WORKING_TREE_CHANGED}.
 */
export async function loadGuidedLocalReview(
  request: GuidedLocalReviewRequest,
  config: AppConfig,
  cwd: string,
  log: (message: string) => void,
  options: GuidedLoadOptions = {},
  dependencies: LocalReviewDependencies = {}
): Promise<LoadedGuidedLocalReview> {
  const { guide, guidePath, source } = request;
  log = isolatedReporter(log);
  checkLoadingCancelled(options.signal);
  const { signal, timeoutMs, runner, fingerprintExclusions = [], ...rest } = options;
  const repository = await resolveGuideRepository(source, cwd, {
    guidePath,
    signal,
    timeoutMs,
    runner,
  });

  const committed = source.kind === 'local-committed';
  const gitDiffArgs = committed ? [source.baseSha, source.headSha] : [...source.diffArgs];
  const loadOptions = { ...rest, signal, timeoutMs, runner };
  const effective = applyStagedUntrackedDefault(config, gitDiffArgs);
  const staged = gitDiffArgs.some(arg => arg === '--staged' || arg === '--cached');
  const review = await loadLocalReview(
    { mode: 'git' },
    gitDiffArgs,
    effective,
    repository,
    log,
    // Untracked files are not part of a commit pair or the index, so the guide never covers them.
    committed || staged ? { ...loadOptions, includeUntracked: false } : loadOptions,
    dependencies
  );
  if (!committed) {
    const fingerprint = await computeGuideFingerprint(
      gitDiffArgs,
      repository,
      fingerprintExclusions,
      loadOptions
    );
    if (fingerprint !== null && fingerprint !== source.fingerprint) {
      review.payload.diagnostics = [
        ...(review.payload.diagnostics ?? []),
        GUIDE_WORKING_TREE_CHANGED,
      ];
      log(`Diff diagnostic: ${GUIDE_WORKING_TREE_CHANGED}`);
    }
  }
  checkLoadingCancelled(signal);

  return {
    ...review,
    guide: guidePayloadForFiles(guide, review.payload.files),
    repository,
    gitDiffArgs,
    config: effective,
  };
}
